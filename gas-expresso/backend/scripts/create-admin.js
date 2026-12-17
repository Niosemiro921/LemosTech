'use strict';

const { AccountStatus, PrismaClient, UserRole } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  const phone = (process.env.ADMIN_PHONE || '').trim();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Administração').trim();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase() || null;

  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL não definido. Indique a ligação Neon antes de executar.');
  }
  if (!phone) throw new Error('ADMIN_PHONE é obrigatório.');
  if (password.length < 10) throw new Error('ADMIN_PASSWORD deve ter pelo menos 10 caracteres.');

  const passwordHash = await bcrypt.hash(password, 12);

  const existing = await prisma.user.findUnique({
    where: { phone_role: { phone, role: UserRole.ADMIN } },
  });

  let user;
  if (existing) {
    user = await prisma.user.update({
      where: { id: existing.id },
      data: {
        name,
        email,
        passwordHash,
        status: AccountStatus.ACTIVE,
        reviewedAt: new Date(),
        reviewNote: null,
      },
    });
  } else {
    user = await prisma.user.create({
      data: {
        phone,
        name,
        email,
        passwordHash,
        role: UserRole.ADMIN,
        status: AccountStatus.ACTIVE,
        reviewedAt: new Date(),
      },
    });
  }

  const driverProfile = await prisma.driverProfile.upsert({
    where: { userId: user.id },
    update: { fullName: name },
    create: {
      userId: user.id,
      fullName: name,
      documentNumber: `ADMIN-${user.id.slice(0, 8).toUpperCase()}`,
      vehicleType: 'ADMIN',
    },
  });

  await prisma.driverWallet.upsert({
    where: { driverId: driverProfile.id },
    update: {},
    create: { driverId: driverProfile.id, minimumOperatingBalance: 10000, balance: 0 },
  });

  console.log(`Administrador ${existing ? 'atualizado' : 'criado'} com sucesso.`);
  console.log(`  id: ${user.id}`);
  console.log(`  telefone: ${user.phone}`);
  console.log(`  nome: ${user.name}`);
  if (user.email) console.log(`  email: ${user.email}`);
  console.log('  estado: ACTIVE | perfil: ADMIN');
}

main()
  .catch((error) => {
    console.error(error?.message || error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
