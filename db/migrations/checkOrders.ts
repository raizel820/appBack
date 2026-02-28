/**
 * Check Orders Status
 */

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function checkOrders() {
  const orders = await prisma.order.findMany({
    select: {
      id: true,
      numberSequence: true,
      numberYear: true,
      fullNumber: true,
      deletedAt: true,
      status: true,
    },
    orderBy: {
      numberSequence: 'asc',
    },
  });

  console.log('Orders:', JSON.stringify(orders, null, 2));
  await prisma.$disconnect();
}

checkOrders().catch(console.error);
