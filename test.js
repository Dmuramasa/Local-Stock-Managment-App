// test-backend.js
import prisma from './electron/database/client.js';

async function runTests() {
  console.log("🚀 Starting Offline Backend & Database Tests...\n");

  try {
    // ---- 1. CLEANUP ----
    // Clear out old records to ensure clean, repeatable testing numbers
    await prisma.sale.deleteMany({});
    await prisma.product.deleteMany({});
    console.log("✨ Step 1: Database cleared successfully.");

    // ---- 2. TEST PRODUCT CREATION ----
    // This simulates what your 'products:create' IPC channel will do
    const testItem = await prisma.product.create({
      data: {
        barcode: "619123456789",
        name: "Mechanical Keyboard",
        buyingCost: 4500.00,  // Cost price
        sellingPrice: 6500.00 // Retail price
      }
    });
    console.log(`📦 Step 2: Product Created -> ${testItem.name} (ID: ${testItem.id})`);

    // ---- 3. TEST TRANSACTION LOGGING (WITH SNAPSHOTS) ----
    // This simulates what your 'sales:log' IPC channel does
    const unitsSold = 2;
    const loggedSale = await prisma.sale.create({
      data: {
        productId: testItem.id,
        quantitySold: unitsSold,
        priceAtSale: testItem.sellingPrice, // Capturing historical retail price
        costAtSale: testItem.buyingCost     // Capturing historical cost price
      }
    });
    console.log(`💰 Step 3: Transaction Logged -> Sold ${loggedSale.quantitySold} units.`);

    // ---- 4. TEST REPORT FILTERING & NET BENEFIT CALCULATION ----
    // This simulates your 'sales:get-report' IPC channel
    const salesRecords = await prisma.sale.findMany({
      include: { product: true }
    });

    let totalRevenue = 0;
    let totalCost = 0;

    // Iterate through items and compute metrics
    salesRecords.forEach(sale => {
      totalRevenue += sale.priceAtSale * sale.quantitySold;
      totalCost += sale.costAtSale * sale.quantitySold;
    });

    const netBenefit = totalRevenue - totalCost;

    console.log("\n=====================================");
    console.log("📊 TERMINAL ANALYTICS REPORT:");
    console.log(`   Gross Revenue: ${totalRevenue.toFixed(2)} DA`);
    console.log(`   Total Baseline Cost: ${totalCost.toFixed(2)} DA`);
    console.log(`   Net Benefit (Profit): ${netBenefit.toFixed(2)} DA`);
    console.log("=====================================");

    // Validation Check
    // Expected Gross: 2 * 6500 = 13000
    // Expected Cost: 2 * 4500 = 9000
    // Expected Net Profit: 4000
    if (netBenefit === 4000.00) {
      console.log("\n🎉 SUCCESS: Database relationships, price snapshots, and formulas match perfectly!");
    } else {
      console.error("\n❌ FAILURE: Numerical mismatch in calculation engine.");
    }

  } catch (error) {
    console.error("❌ Test crashed with error:", error);
  } finally {
    // Safely sever connection pool to SQLite so the terminal script can exit cleanly
    await prisma.$disconnect();
  }
}

runTests();