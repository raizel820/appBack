/**
 * Migration: Backfill OrderNumbers table from existing Order records
 * Groups existing orders by year and assigns sequence numbers
 */

import { db } from '@/lib/db';

async function backfillOrderNumbers() {
  console.log('Starting OrderNumbers backfill...');

  // Get all existing orders sorted by date (chronological order)
  const orders = await db.order.findMany({
    where: {
      deletedAt: null, // Only process non-deleted orders
    },
    orderBy: {
      date: 'asc', // Oldest first
    },
    select: {
      id: true,
      orderNumber: true,
      numberYear: true,
      numberSequence: true,
      date: true,
    },
  });

  console.log(`Found ${orders.length} orders to process`);

  // Group orders by year
  const ordersByYear: Map<number, typeof orders> = new Map();

  for (const order of orders) {
    const year = order.numberYear;
    if (!ordersByYear.has(year)) {
      ordersByYear.set(year, []);
    }
    ordersByYear.get(year)!.push(order);
  }

  console.log(`Orders spread across ${ordersByYear.size} years: ${Array.from(ordersByYear.keys()).sort().join(', ')}`);

  // For each year, assign sequence numbers (1, 2, 3, ...)
  let totalInserted = 0;

  for (const [year, yearOrders] of Array.from(ordersByYear.entries())) {
    console.log(`\nProcessing year ${year} with ${yearOrders.length} orders...`);

    let seq = 1;
    for (const order of yearOrders) {
      try {
        // Check if this order number already exists in OrderNumbers
        const existing = await db.orderNumbers.findFirst({
          where: {
            year,
            seq: order.numberSequence,
          },
        });

        if (existing) {
          console.log(`  Order ${order.id} (${order.orderNumber}/${year}) - seq ${order.numberSequence} - already exists in OrderNumbers, skipping...`);
          continue; // Skip this order
        }

        // Create OrderNumbers entry
        await db.orderNumbers.create({
          data: {
            year,
            seq: seq,
            state: 'USED', // Mark as used since the order exists
            reservedBy: `migration-${order.id}`,
            reservedAt: order.date,
          },
        });

        console.log(`  Order ${order.id} (${order.orderNumber}/${year}) - assigned seq ${seq}`);
        totalInserted++;
        seq++;
      } catch (error) {
        console.error(`  Error processing order ${order.id}:`, error);
      }
    }
  }

  // Set next sequence counters for each year
  for (const [year, yearOrders] of Array.from(ordersByYear.entries())) {
    const maxSeq = yearOrders.length;
    const counter = await db.serialNumberCounter.findUnique({
      where: { year },
    });

    if (counter) {
      await db.serialNumberCounter.update({
        where: { id: counter.id },
        data: {
          lastCounter: maxSeq,
        },
      });
      console.log(`Updated SerialNumberCounter for year ${year}: lastCounter = ${maxSeq}`);
    } else {
      // Create counter if it doesn't exist
      await db.serialNumberCounter.create({
        data: {
          year,
          lastCounter: maxSeq,
        },
      });
      console.log(`Created SerialNumberCounter for year ${year}: lastCounter = ${maxSeq}`);
    }
  }

  console.log(`\nBackfill complete! Inserted ${totalInserted} OrderNumbers records`);
  return {
    success: true,
    ordersProcessed: orders.length,
    recordsInserted: totalInserted,
    yearsProcessed: ordersByYear.size,
  };
}

// Run the migration
backfillOrderNumbers()
  .then(result => {
    console.log('Migration result:', result);
    process.exit(0);
  })
  .catch(error => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
