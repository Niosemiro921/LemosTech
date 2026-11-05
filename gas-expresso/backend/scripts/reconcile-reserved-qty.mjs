import pkg from '@prisma/client';

const { PrismaClient } = pkg;
const prisma = new PrismaClient();
const APPLY = process.argv.includes('--apply');

const TERMINAL = ['CANCELLED', 'FAILED', 'DELIVERED', 'COMPLETED'];

async function main() {
  const orders = await prisma.order.findMany({
    where: { status: { notIn: TERMINAL } },
    select: { id: true, supplierId: true, items: { select: { variantId: true, quantity: true } } },
  });

  const expected = new Map();
  for (const order of orders) {
    if (!order.supplierId) continue;
    for (const item of order.items) {
      const key = `${order.supplierId}:${item.variantId}`;
      expected.set(key, (expected.get(key) ?? 0) + item.quantity);
    }
  }

  const inventory = await prisma.inventoryItem.findMany({
    select: { id: true, supplierId: true, variantId: true, reservedQty: true },
  });

  let changes = 0;
  for (const inv of inventory) {
    const key = `${inv.supplierId}:${inv.variantId}`;
    const target = expected.get(key) ?? 0;
    if (target === inv.reservedQty) continue;
    changes += 1;
    const delta = target - inv.reservedQty;
    console.log(`  ${key}: reservado ${inv.reservedQty} -> ${target} (${delta > 0 ? '+' : ''}${delta})`);
    if (!APPLY) continue;
    await prisma.$transaction(async (tx) => {
      await tx.inventoryItem.update({ where: { id: inv.id }, data: { reservedQty: target } });
      await tx.inventoryMovement.create({
        data: {
          inventoryId: inv.id,
          type: 'ADJUSTMENT',
          quantity: delta,
          note: `Reconciliação de reservas (${inv.reservedQty} -> ${target}).`,
        },
      });
    });
  }

  console.log(`\n${changes} item(ns) de inventário desalinhados.`);
  console.log(APPLY ? 'Alterações aplicadas.' : 'Modo pré-visualização. Corra com --apply para aplicar.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
