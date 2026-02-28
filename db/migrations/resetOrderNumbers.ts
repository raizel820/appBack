/**
 * Reset OrderNumbers table (for re-running migration)
 */

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function resetOrderNumbers() {
  console.log('🔄 Resetting OrderNumber table...\n');

  // Reset order.orderNumber fields
  const updated = await prisma.order.updateMany({
    data: { orderNumber: null },
  });
  console.log(`✅ Reset ${updated.count} order references`);

  // Delete all OrderNumber records
  const deleted = await prisma.orderNumber.deleteMany({});
  console.log(`✅ Deleted ${deleted.count} OrderNumber records`);

  console.log('\n✅ Reset completed!');
  await prisma.$disconnect();
}

resetOrderNumbers().catch(console.error);
