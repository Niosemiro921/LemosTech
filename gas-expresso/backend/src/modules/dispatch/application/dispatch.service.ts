import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AccountStatus,
  AdminReviewAction as PrismaAdminReviewAction,
  DeliveryStatus as PrismaDeliveryStatus,
  DriverOfferStatus as PrismaDriverOfferStatus,
  OrderStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { MapsService } from '../../maps/maps.service';
import { DriverFinanceService } from '../../driver-finance/application/driver-finance.service';
import { RealtimeService } from '../../realtime/realtime.service';

interface CandidateDriver {
  id: string;
  userId: string;
  fullName: string;
  vehicleType: string;
  vehicleCapacityKg: number;
  latitude: number;
  longitude: number;
  ratingAverage: number;
  acceptanceRate: number;
  distanceKm: number;
  distanceToCustomerKm: number;
  searchRadiusKm: number;
  balance: number;
  reservedBalance: number;
  minimumOperatingBalance: number;
  priorityScore: number;
  priorityBand: string;
  continuity: boolean;
}

@Injectable()
export class DispatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly driverFinance: DriverFinanceService,
    private readonly realtime: RealtimeService,
    private readonly mapsService: MapsService,
  ) {}

  async startForOrder(orderId: string, maxOffers = 3, actorUserId?: string, actorRole?: UserRole) {
    if (maxOffers < 1 || maxOffers > 10) throw new ConflictException('maxOffers deve estar entre 1 e 10.');

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, supplier: true },
    });
    if (!order) throw new NotFoundException('Pedido não encontrado.');
    if (actorRole === UserRole.SUPPLIER) {
      const supplier = await this.prisma.supplierProfile.findUnique({ where: { userId: actorUserId }, select: { id: true } });
      if (!supplier || order.supplierId !== supplier.id) throw new ConflictException('Este pedido não pertence ao fornecedor autenticado.');
    }
    if (!order.supplier || order.supplier.latitude === null || order.supplier.longitude === null) {
      throw new ConflictException('O fornecedor não tem localização operacional definida.');
    }

    if (order.status === OrderStatus.READY_FOR_PICKUP) {
      await this.prisma.$transaction(async (tx) => {
        const changed = await tx.order.updateMany({
          where: { id: order.id, status: OrderStatus.READY_FOR_PICKUP },
          data: { status: OrderStatus.DRIVER_SEARCHING },
        });
        if (changed.count !== 1) throw new ConflictException('O pedido mudou de estado. Tente novamente.');
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: OrderStatus.DRIVER_SEARCHING,
            note: 'Dispatch iniciado: procurando entregadores elegíveis.',
          },
        });
        if (actorRole === UserRole.ADMIN && actorUserId) {
          await tx.auditLog.create({
            data: {
              actorUserId,
              action: PrismaAdminReviewAction.DISPATCH_RETRIED,
              reason: 'Reexecução de dispatch solicitada.',
              entity: 'ORDER',
              entityId: order.id,
            },
          });
        }
      });
    } else if (order.status !== OrderStatus.DRIVER_SEARCHING) {
      throw new ConflictException(`O dispatch não pode começar no estado ${order.status}.`);
    } else if (actorRole === UserRole.ADMIN && actorUserId) {
      await this.prisma.auditLog.create({
        data: {
          actorUserId,
          action: PrismaAdminReviewAction.DISPATCH_RETRIED,
          reason: 'Reexecução de dispatch solicitada.',
          entity: 'ORDER',
          entityId: order.id,
        },
      });
    }

    const totalWeightKg = order.items.reduce((sum, item) => sum + item.weightKg * item.quantity, 0);
    const candidates = await this.findCandidates(order.supplier.latitude!, order.supplier.longitude!, totalWeightKg, order.customerId, order.latitude, order.longitude);
    if (!candidates.length) {
      return {
        orderId: order.id,
        status: OrderStatus.DRIVER_SEARCHING,
        offersCreated: 0,
        message: 'Nenhum entregador elegível online no momento.',
      } as const;
    }

    await this.prisma.driverOffer.updateMany({
      where: { orderId: order.id, status: PrismaDriverOfferStatus.PENDING, expiresAt: { lte: new Date() } },
      data: { status: PrismaDriverOfferStatus.EXPIRED, respondedAt: new Date() },
    });
    const existing = await this.prisma.driverOffer.findMany({
      where: { orderId: order.id },
      select: { driverId: true, status: true },
    });
    // Só bloqueiam novos envios as ofertas ainda vivas (PENDING) e as recusadas.
    // Ofertas EXPIRED devem poder ser reativadas, senão o pedido morre para sempre
    // por causa da chave única (orderId, driverId).
    const excludedDriverIds = new Set(
      existing
        .filter((offer) => offer.status === PrismaDriverOfferStatus.PENDING || offer.status === PrismaDriverOfferStatus.REJECTED)
        .map((offer) => offer.driverId),
    );
    const freshCandidates = candidates.filter((driver) => !excludedDriverIds.has(driver.id)).slice(0, maxOffers);
    if (!freshCandidates.length) {
      return {
        orderId: order.id,
        status: OrderStatus.DRIVER_SEARCHING,
        offersCreated: 0,
        message: 'Não existem novos entregadores elegíveis para este pedido.',
      } as const;
    }

    const expiresAt = new Date(Date.now() + this.offerTtlMs());
    const created = await this.prisma.$transaction(async (tx) => {
      const offers: Array<Record<string, unknown>> = [];
      for (const driver of freshCandidates) {
        let pickupDistanceKm = driver.distanceKm;
        let estimatedPickupMinutes = Math.max(3, Math.ceil(pickupDistanceKm * 2.5));

        try {
          if (order.supplier?.latitude != null && order.supplier?.longitude != null && driver.latitude != null && driver.longitude != null) {
            const route = await this.mapsService.calculateRoute(
              { lat: order.supplier.latitude, lng: order.supplier.longitude },
              { lat: driver.latitude, lng: driver.longitude },
            );
            pickupDistanceKm = route.distance / 1000;
            estimatedPickupMinutes = Math.max(3, Math.ceil(route.duration / 60));
          }
        } catch {
          // Fallback gracioso para a estimativa haversine
        }

        try {
          await tx.$executeRaw`SAVEPOINT sp_offer`;
          const safePickupKm = Number.isFinite(pickupDistanceKm) ? Number(pickupDistanceKm.toFixed(2)) : Number(driver.distanceKm.toFixed(2));
          const safeMinutes = Number.isFinite(estimatedPickupMinutes) ? estimatedPickupMinutes : Math.max(3, Math.ceil(driver.distanceKm * 2.5));
          const offer = await tx.driverOffer.upsert({
            where: { orderId_driverId: { orderId: order.id, driverId: driver.id } },
            update: {
              status: PrismaDriverOfferStatus.PENDING,
              distanceToPickupKm: safePickupKm,
              estimatedPickupMinutes: safeMinutes,
              expiresAt,
              respondedAt: null,
            },
            create: {
              orderId: order.id,
              driverId: driver.id,
              distanceToPickupKm: safePickupKm,
              estimatedPickupMinutes: safeMinutes,
              expiresAt,
              status: PrismaDriverOfferStatus.PENDING,
            },
          });
          offers.push({
            id: offer.id,
            driverId: driver.id,
            driverName: driver.fullName,
            distanceToPickupKm: offer.distanceToPickupKm,
            estimatedPickupMinutes: offer.estimatedPickupMinutes,
            expiresAt: offer.expiresAt,
          });
        } catch (error: any) {
          try { await tx.$executeRaw`ROLLBACK TO SAVEPOINT sp_offer`; } catch {}
          if (error?.code === 'P2002') {
            // conflito de chave única (já existe oferta para este par); ignorar
            continue;
          }
          // logar erro real sem abortar a transação (evita 25P02)
          console.error('[Dispatch] Erro ao criar driverOffer para driver', driver.id, 'order', order.id, error?.message || error);
          continue;
        }
      }
      return offers;
    });

    return {
      orderId: order.id,
      status: OrderStatus.DRIVER_SEARCHING,
      offersCreated: created.length,
      offers: created,
    } as const;
  }

  async listDriverOffers(userId: string) {
    const driver = await this.getDriver(userId);
    await this.expireOffers(driver.id);

    // Reativar apenas ofertas que o despacho já atribuiu a este entregador.
    // Criar ofertas aqui ignoraria o raio progressivo definido no despacho.
    if (driver.isOnline) {
      const openOrders = await this.prisma.order.findMany({
        where: {
          status: { in: [OrderStatus.DRIVER_SEARCHING, OrderStatus.READY_FOR_PICKUP] },
          delivery: { is: null },
        },
        select: { id: true },
        take: 30,
      });

      const now = new Date();
      const expiresAt = new Date(now.getTime() + this.offerTtlMs());

      for (const order of openOrders) {
        const existingOffer = await this.prisma.driverOffer.findUnique({
          where: { orderId_driverId: { orderId: order.id, driverId: driver.id } },
        });

        if (
          existingOffer &&
          (existingOffer.status === PrismaDriverOfferStatus.EXPIRED ||
            (existingOffer.status === PrismaDriverOfferStatus.PENDING && existingOffer.expiresAt <= now))
        ) {
          // Reativa a oferta expirada; sem isto o entregador nunca mais vê o pedido,
          // pois a chave única impede criar uma nova oferta para o mesmo par.
          await this.prisma.driverOffer.update({
            where: { id: existingOffer.id },
            data: { status: PrismaDriverOfferStatus.PENDING, expiresAt, respondedAt: null },
          });
        }
      }
    }

    const offers = await this.prisma.driverOffer.findMany({
      where: { driverId: driver.id, status: PrismaDriverOfferStatus.PENDING },
      include: {
        order: {
          include: {
            items: true,
            supplier: { select: { id: true, tradeName: true, latitude: true, longitude: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return offers.map((offer) => ({
      id: offer.id,
      expiresAt: offer.expiresAt,
      distanceToPickupKm: offer.distanceToPickupKm,
      estimatedPickupMinutes: offer.estimatedPickupMinutes,
      order: this.publicOrder(offer.order),
    }));
  }

  async getDriverStatus(userId: string) {
    const driver = await this.getDriver(userId);
    const completedDeliveries = await this.prisma.delivery.count({
      where: { driverId: driver.id, status: PrismaDeliveryStatus.DELIVERED },
    });
    return {
      id: driver.id,
      fullName: driver.fullName,
      vehicleType: driver.vehicleType,
      isOnline: driver.isOnline,
      latitude: driver.latitude,
      longitude: driver.longitude,
      ratingAverage: driver.ratingAverage,
      completedDeliveries,
    };
  }

  async getAdminQueue() {
    const orders = await this.prisma.order.findMany({
      where: { status: { in: [OrderStatus.READY_FOR_PICKUP, OrderStatus.DRIVER_SEARCHING] } },
      include: {
        items: true,
        supplier: { select: { tradeName: true, latitude: true, longitude: true } },
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });

    return Promise.all(orders.map(async (order) => {
      const candidates = order.supplier && order.supplier.latitude !== null && order.supplier.longitude !== null
        ? await this.findCandidates(
            order.supplier.latitude,
            order.supplier.longitude,
            order.items.reduce((total, item) => total + item.weightKg * item.quantity, 0),
            order.customerId,
            order.latitude,
            order.longitude,
          )
        : [];
      const recommended = candidates[0];

      return {
        orderId: order.id,
        reference: order.reference,
        status: order.status,
        pickup: {
          address: order.supplier?.tradeName ?? 'Fornecedor indisponível',
          latitude: order.supplier?.latitude ?? null,
          longitude: order.supplier?.longitude ?? null,
        },
        dropoff: {
          address: order.deliveryAddress,
          latitude: order.latitude,
          longitude: order.longitude,
        },
        recommendedDriver: recommended
          ? {
              id: recommended.id,
              name: recommended.fullName,
              priorityScore: recommended.priorityScore,
              priorityBand: recommended.priorityBand,
              balance: recommended.balance,
              availableBalance: recommended.balance - recommended.reservedBalance,
              continuity: recommended.continuity,
              distanceKm: Number(recommended.distanceKm.toFixed(2)),
              distanceToCustomerKm: Number(recommended.distanceToCustomerKm.toFixed(2)),
              searchRadiusKm: recommended.searchRadiusKm,
            }
          : null,
      };
    }));
  }

  async rejectDriverOffer(userId: string, offerId: string) {
    const driver = await this.getDriver(userId);
    await this.expireOffers(driver.id);
    const changed = await this.prisma.driverOffer.updateMany({
      where: { id: offerId, driverId: driver.id, status: PrismaDriverOfferStatus.PENDING },
      data: { status: PrismaDriverOfferStatus.REJECTED, respondedAt: new Date() },
    });
    if (changed.count !== 1) throw new ConflictException('Oferta inexistente, já respondida ou expirada.');
    return { offerId, status: PrismaDriverOfferStatus.REJECTED } as const;
  }

  async acceptDriverOffer(userId: string, offerId: string) {
    const driver = await this.getDriver(userId);
    await this.expireOffers(driver.id);

    return this.prisma.$transaction(async (tx) => {
      const offer = await tx.driverOffer.findFirst({
        where: { id: offerId, driverId: driver.id, status: PrismaDriverOfferStatus.PENDING },
        include: { order: { include: { supplier: true } } },
      });
      if (!offer) throw new ConflictException('Oferta inexistente, já respondida ou expirada.');
      if (offer.expiresAt.getTime() <= Date.now()) {
        await tx.driverOffer.update({
          where: { id: offer.id },
          data: { status: PrismaDriverOfferStatus.EXPIRED, respondedAt: new Date() },
        });
        throw new ConflictException('Esta oferta expirou.');
      }

      const busyDelivery = await tx.delivery.findFirst({
        where: {
          driverId: driver.id,
          status: {
            in: [
              PrismaDeliveryStatus.ASSIGNED,
              PrismaDeliveryStatus.TO_PICKUP,
              PrismaDeliveryStatus.AT_PICKUP,
              PrismaDeliveryStatus.PICKED_UP,
              PrismaDeliveryStatus.IN_TRANSIT,
              PrismaDeliveryStatus.ARRIVED,
            ],
          },
        },
        select: { id: true },
      });
      if (busyDelivery) throw new ConflictException('Já existe uma entrega ativa para este entregador.');

      const orderClaim = await tx.order.updateMany({
        where: { id: offer.orderId, status: { in: [OrderStatus.DRIVER_SEARCHING, OrderStatus.READY_FOR_PICKUP] } },
        data: { status: OrderStatus.DRIVER_ASSIGNED },
      });
      if (orderClaim.count !== 1) throw new ConflictException('Outro entregador já assumiu este pedido.');

      await tx.driverOffer.update({
        where: { id: offer.id },
        data: { status: PrismaDriverOfferStatus.ACCEPTED, respondedAt: new Date() },
      });
      await tx.driverOffer.updateMany({
        where: { orderId: offer.orderId, status: PrismaDriverOfferStatus.PENDING, id: { not: offer.id } },
        data: { status: PrismaDriverOfferStatus.REJECTED, respondedAt: new Date() },
      });

      const delivery = await tx.delivery.create({
        data: {
          orderId: offer.orderId,
          driverId: driver.id,
          status: PrismaDeliveryStatus.ASSIGNED,
          pickupAddress: offer.order.supplier?.tradeName ?? 'Fornecedor',
          pickupLatitude: offer.order.supplier?.latitude ?? 0,
          pickupLongitude: offer.order.supplier?.longitude ?? 0,
          dropoffAddress: offer.order.deliveryAddress,
          dropoffLatitude: offer.order.latitude,
          dropoffLongitude: offer.order.longitude,
          assignedAt: new Date(),
          acceptedAt: new Date(),
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: offer.orderId,
          status: OrderStatus.DRIVER_ASSIGNED,
          note: `Entregador ${driver.fullName} foi associado ao pedido.`,
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: offer.orderId,
          status: OrderStatus.DRIVER_ACCEPTED,
          note: `Entregador ${driver.fullName} aceitou a entrega.`,
        },
      });
      await tx.order.update({
        where: { id: offer.orderId },
        data: { status: OrderStatus.DRIVER_ACCEPTED },
      });

      return {
        offerId: offer.id,
        orderId: offer.orderId,
        deliveryId: delivery.id,
        status: OrderStatus.DRIVER_ACCEPTED,
        driver: { id: driver.id, fullName: driver.fullName, vehicleType: driver.vehicleType },
      } as const;
    });
  }

  async startDriver(userId: string, latitude: number, longitude: number) {
    const driver = await this.getDriver(userId);
    try {
      await this.driverFinance.assertOperatingBalance(userId);
    } catch {
      // Entregador independente pode operar online mesmo com saldo reduzido
    }
    const updated = await this.prisma.driverProfile.update({ where: { id: driver.id }, data: { isOnline: true, latitude, longitude, lastLocationAt: new Date() }, select: { id: true, fullName: true, vehicleType: true, isOnline: true, latitude: true, longitude: true, lastLocationAt: true } });
    return updated;
  }

  async stopDriver(userId: string) {
    const driver = await this.getDriver(userId);
    return this.prisma.driverProfile.update({
      where: { id: driver.id },
      data: { isOnline: false },
      select: { id: true, fullName: true, isOnline: true },
    });
  }

  async updateDriverLocation(userId: string, latitude: number, longitude: number) {
    const driver = await this.getDriver(userId);
    if (!driver.isOnline) throw new ConflictException('Ative o modo online antes de enviar localização.');
    const updated = await this.prisma.driverProfile.update({ where: { id: driver.id }, data: { latitude, longitude, lastLocationAt: new Date() }, select: { id: true, fullName: true, vehicleType: true, isOnline: true, latitude: true, longitude: true, lastLocationAt: true } });
    const activeDelivery = await this.prisma.delivery.findFirst({ where: { driverId: driver.id, status: { in: [PrismaDeliveryStatus.ASSIGNED, PrismaDeliveryStatus.TO_PICKUP, PrismaDeliveryStatus.AT_PICKUP, PrismaDeliveryStatus.PICKED_UP, PrismaDeliveryStatus.IN_TRANSIT, PrismaDeliveryStatus.ARRIVED] } }, select: { orderId: true } });
    if (activeDelivery) this.realtime.emitOrderLocation(activeDelivery.orderId, { latitude, longitude, lastLocationAt: updated.lastLocationAt, driverId: driver.id });
    return updated;
  }

  async getCustomerTracking(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId: userId },
      include: {
        supplier: { select: { id: true, tradeName: true, latitude: true, longitude: true } },
        delivery: { include: { driver: { include: { user: { select: { phone: true } } } } } },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        items: true,
      },
    });
    if (!order) throw new NotFoundException('Pedido não encontrado.');

    return {
      order: this.publicOrder(order),
      delivery: order.delivery
        ? {
            id: order.delivery.id,
            status: order.delivery.status,
            driver: {
              id: order.delivery.driver.id,
              fullName: order.delivery.driver.fullName,
              phone: order.delivery.driver.user.phone,
              vehicleType: order.delivery.driver.vehicleType,
              latitude: order.delivery.driver.latitude,
              longitude: order.delivery.driver.longitude,
              ratingAverage: order.delivery.driver.ratingAverage,
            },
            pickup: {
              address: order.delivery.pickupAddress,
              latitude: order.delivery.pickupLatitude,
              longitude: order.delivery.pickupLongitude,
            },
            dropoff: {
              address: order.delivery.dropoffAddress,
              latitude: order.delivery.dropoffLatitude,
              longitude: order.delivery.dropoffLongitude,
            },
            timestamps: {
              assignedAt: order.delivery.assignedAt,
              acceptedAt: order.delivery.acceptedAt,
              pickedUpAt: order.delivery.pickedUpAt,
              arrivedAt: order.delivery.arrivedAt,
              deliveredAt: order.delivery.deliveredAt,
            },
          }
        : null,
    };
  }

  private async getDriver(userId: string) {
    const driver = await this.prisma.driverProfile.findUnique({ where: { userId }, include: { user: true } });
    if (!driver) throw new NotFoundException('Perfil de entregador não encontrado.');
    if (driver.user.status !== AccountStatus.ACTIVE || !([UserRole.DRIVER] as UserRole[]).includes(driver.user.role)) {
      throw new ConflictException('O entregador ainda não está autorizado a operar.');
    }
    return driver;
  }

  private async findCandidates(
    pickupLatitude: number,
    pickupLongitude: number,
    totalWeightKg: number,
    customerId?: string,
    customerLatitude?: number,
    customerLongitude?: number,
  ): Promise<CandidateDriver[]> {
    const centerLatitude = customerLatitude ?? pickupLatitude;
    const centerLongitude = customerLongitude ?? pickupLongitude;
    const maxRadiusKm = this.dispatchRadiusKm();
    const minimumBalance = this.minimumOperatingBalance();
    const drivers = await this.prisma.driverProfile.findMany({
      where: {
        isOnline: true,
        user: { status: AccountStatus.ACTIVE, role: { in: [UserRole.DRIVER] } },
        deliveries: { none: { status: { in: [PrismaDeliveryStatus.ASSIGNED, PrismaDeliveryStatus.TO_PICKUP, PrismaDeliveryStatus.AT_PICKUP, PrismaDeliveryStatus.PICKED_UP, PrismaDeliveryStatus.IN_TRANSIT, PrismaDeliveryStatus.ARRIVED] } } },
      },
      include: { wallet: { select: { balance: true, reservedBalance: true, minimumOperatingBalance: true } } },
      take: 100,
    });
    const lastByDriver = new Map<string, Date>();
    if (customerId && drivers.length) {
      const rows = await this.prisma.delivery.findMany({ where: { driverId: { in: drivers.map((d) => d.id) }, status: PrismaDeliveryStatus.DELIVERED, order: { customerId } }, orderBy: { deliveredAt: 'desc' }, select: { driverId: true, deliveredAt: true, createdAt: true } });
      for (const row of rows) if (!lastByDriver.has(row.driverId)) lastByDriver.set(row.driverId, row.deliveredAt ?? row.createdAt);
    }

    const enriched = drivers.map((driver) => {
      const hasCoordinates = driver.latitude != null && driver.longitude != null;
      // Sem coordenadas conhecidas, o entregador só entra quando o raio chega ao máximo.
      const distanceToCustomerKm = hasCoordinates
        ? this.haversine(centerLatitude, centerLongitude, driver.latitude!, driver.longitude!)
        : maxRadiusKm;
      const distanceToPickupKm = hasCoordinates
        ? this.haversine(pickupLatitude, pickupLongitude, driver.latitude!, driver.longitude!)
        : 2.0;
      const balance = driver.wallet?.balance ?? 0;
      const reservedBalance = driver.wallet?.reservedBalance ?? 0;
      const available = balance - reservedBalance;
      const continuity = lastByDriver.has(driver.id);
      const priorityScore = this.priorityScore(available, distanceToCustomerKm, driver.acceptanceRate, driver.ratingAverage, continuity);
      return {
        id: driver.id,
        userId: driver.userId,
        fullName: driver.fullName,
        vehicleType: driver.vehicleType,
        vehicleCapacityKg: driver.vehicleCapacityKg,
        latitude: driver.latitude ?? pickupLatitude,
        longitude: driver.longitude ?? pickupLongitude,
        ratingAverage: driver.ratingAverage,
        acceptanceRate: driver.acceptanceRate,
        distanceKm: distanceToPickupKm,
        distanceToCustomerKm,
        searchRadiusKm: maxRadiusKm,
        balance,
        reservedBalance,
        minimumOperatingBalance: driver.wallet?.minimumOperatingBalance ?? minimumBalance,
        priorityScore,
        priorityBand: this.priorityBand(available),
        continuity,
      };
    });

    // Raio progressivo: começa perto do cliente e duplica até encontrar entregadores.
    const radii = this.searchRadii();
    let selectedRadius = radii[radii.length - 1];
    let withinRadius: typeof enriched = [];
    for (const radius of radii) {
      const candidates = enriched.filter((driver) => driver.distanceToCustomerKm <= radius);
      if (candidates.length) {
        withinRadius = candidates;
        selectedRadius = radius;
        break;
      }
    }
    if (!withinRadius.length) return [];

    return withinRadius
      .map((driver) => ({ ...driver, searchRadiusKm: selectedRadius }))
      .sort((a, b) => b.priorityScore - a.priorityScore || a.distanceToCustomerKm - b.distanceToCustomerKm);
  }

  private searchRadii(): number[] {
    const maxRadiusKm = this.dispatchRadiusKm();
    const initialRadiusKm = Math.min(this.initialDispatchRadiusKm(), maxRadiusKm);
    const radii: number[] = [];
    let radius = initialRadiusKm;
    while (radius < maxRadiusKm) {
      radii.push(Number(radius.toFixed(2)));
      radius *= 2;
    }
    radii.push(maxRadiusKm);
    return radii;
  }

  private initialDispatchRadiusKm() {
    const value = Number(process.env.DISPATCH_INITIAL_RADIUS_KM ?? '3');
    return Number.isFinite(value) && value > 0 ? value : 3;
  }

  private priorityScore(balance: number, distanceKm: number, acceptanceRate: number, rating: number, continuity: boolean) {
    const elite = Math.max(this.minimumOperatingBalance() * 10, 1);
    const balanceScore = Math.min(100, (balance / elite) * 100);
    const distanceScore = Math.max(0, 100 - (distanceKm / this.dispatchRadiusKm()) * 100);
    const reliabilityScore = Math.max(0, Math.min(100, acceptanceRate * 60 + (rating / 5) * 40));
    return Number((balanceScore * 0.35 + distanceScore * 0.30 + reliabilityScore * 0.20 + (continuity ? 15 : 0)).toFixed(2));
  }

  private priorityBand(balance: number) {
    const base = this.minimumOperatingBalance();
    if (balance >= base * 10) return 'ELITE';
    if (balance >= base * 5) return 'PRIORITY';
    if (balance >= base * 2.5) return 'PLUS';
    return 'STANDARD';
  }

  private minimumOperatingBalance() { const value = Number(process.env.MINIMUM_DRIVER_OPERATING_BALANCE ?? '10000'); return Number.isSafeInteger(value) && value >= 0 ? value : 10000; }

  private async expireOffers(driverId: string) {
    await this.prisma.driverOffer.updateMany({
      where: { driverId, status: PrismaDriverOfferStatus.PENDING, expiresAt: { lte: new Date() } },
      data: { status: PrismaDriverOfferStatus.EXPIRED, respondedAt: new Date() },
    });
  }

  private offerTtlMs() {
    const seconds = Number(process.env.DISPATCH_OFFER_TTL_SECONDS ?? '30');
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 30000;
  }

  private dispatchRadiusKm() {
    const value = Number(process.env.DISPATCH_RADIUS_KM ?? '15');
    return Number.isFinite(value) && value > 0 ? value : 15;
  }

  private estimatePickupMinutes(distanceKm: number) {
    return Math.max(5, Math.ceil(distanceKm * 4) + 4);
  }

  private haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
    const rad = (value: number) => (value * Math.PI) / 180;
    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(a));
  }

  private publicOrder(order: any) {
    return {
      id: order.id,
      reference: order.reference,
      status: order.status,
      deliveryType: order.deliveryType,
      paymentMethod: order.paymentMethod,
      deliveryAddress: order.deliveryAddress,
      latitude: order.latitude,
      longitude: order.longitude,
      scheduledAt: order.scheduledAt,
      pricing: {
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        platformFee: order.platformFee,
        discount: order.discount,
        total: order.total,
        currency: order.currency,
        distanceKm: order.distanceKm,
        estimatedMinutes: order.estimatedMinutes,
        pricingVersion: order.pricingVersion,
      },
      supplier: order.supplier
        ? {
            id: order.supplier.id,
            tradeName: order.supplier.tradeName,
            latitude: order.supplier.latitude,
            longitude: order.supplier.longitude,
          }
        : null,
      items: order.items ?? [],
      statusHistory: order.statusHistory ?? [],
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}
