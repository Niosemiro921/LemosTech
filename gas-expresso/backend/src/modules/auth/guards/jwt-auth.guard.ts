import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { Request } from 'express';

interface JwtPayload {
  sub: string;
  role: string;
  status: string;
  phone: string;
  jti?: string;
  iat?: number;
  exp?: number;
}

type AuthenticatedRequest = Request & {
  user?: JwtPayload;
};

interface CachedAccount {
  role: string;
  status: string;
  expiresAt: number;
}

const ACCOUNT_CACHE_TTL_MS = 30_000;
const ACCOUNT_CACHE_MAX_ENTRIES = 10_000;

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly accountCache = new Map<string, CachedAccount>();

  constructor(private readonly jwtService: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<AuthenticatedRequest>();

    const authorization = request.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        'Token de autenticação não fornecido.',
      );
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      throw new UnauthorizedException(
        'Token de autenticação não fornecido.',
      );
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado.');
    }

    if (payload.jti) {
      const revoked = await this.prisma.revokedToken.findUnique({ where: { jti: payload.jti } });
      if (revoked && revoked.expiresAt > new Date()) throw new UnauthorizedException('Sessão terminada.');
      if (revoked && revoked.expiresAt <= new Date()) {
        await this.prisma.revokedToken.delete({ where: { jti: payload.jti } }).catch(() => undefined);
      }
    }

    const account = await this.resolveAccount(payload.sub);
    if (account.status === 'SUSPENDED' || account.status === 'REJECTED') {
      throw new UnauthorizedException('Conta suspensa ou rejeitada.');
    }

    request.user = { ...payload, role: account.role, status: account.status };
    return true;
  }

  private async resolveAccount(userId: string): Promise<Pick<CachedAccount, 'role' | 'status'>> {
    const cached = this.accountCache.get(userId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached;
    }
    if (cached) {
      this.accountCache.delete(userId);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, status: true },
    });
    if (!user) throw new UnauthorizedException('Sessão inválida.');

    const entry: CachedAccount = {
      role: user.role,
      status: user.status,
      expiresAt: Date.now() + ACCOUNT_CACHE_TTL_MS,
    };
    this.accountCache.set(userId, entry);
    this.evictAccountCache();
    return entry;
  }

  private evictAccountCache() {
    if (this.accountCache.size <= ACCOUNT_CACHE_MAX_ENTRIES) return;

    const now = Date.now();
    for (const [userId, entry] of this.accountCache) {
      if (entry.expiresAt <= now) this.accountCache.delete(userId);
    }
    if (this.accountCache.size <= ACCOUNT_CACHE_MAX_ENTRIES) return;

    const excess = this.accountCache.size - ACCOUNT_CACHE_MAX_ENTRIES;
    let removed = 0;
    for (const userId of this.accountCache.keys()) {
      this.accountCache.delete(userId);
      if (++removed >= excess) break;
    }
  }
}
