// electron/ipc/saleIPC.js
import { ipcMain } from 'electron';
import prisma from '../database/client.js';
import { checkAndCreateLowStockNotification } from './notificationIPC.js';

export function registerSaleHandlers() {
  
  // 1. Route to log an entire checkout cart at once
ipcMain.handle('sales:log', async (event, cartItems) => {
  try {
    // Expecting cartItems array format: 
    // Standard: [{ productId: 1, bottleId: 2, quantitySold: 2 }]
    // Without Glass: [{ productId: 1, bottleId: null, withoutGlass: true, customCapacityMl: 30, customPrice: 1500, quantitySold: 1 }]
    if (!cartItems || cartItems.length === 0) {
      return { success: false, error: 'Cannot process an empty cart' };
    }

    const result = await prisma.$transaction(async (tx) => {
      let globalCartRevenue = 0;
      let globalCartCost = 0;
      const itemsToCreate = [];

      for (const item of cartItems) {
        const product = await tx.product.findUnique({ where: { id: parseInt(item.productId) } });
        if (!product) throw new Error(`Perfume concentrate profile ID ${item.productId} not found`);

        const qty = parseInt(item.quantitySold) || 1;
        const ALCOHOL_COST_PER_BOTTLE = parseFloat(process.env.ALCHOHOL_STANDARD_PRICE) || 10.0;
        
        let pureOilVolumeNeeded = 0;
        let unitCost = 0;
        let unitPrice = 0;

        // --- SAFE CHECK FOR WITHOUT-GLASS / OVERRIDE MODE ---
        // Ensure we don't treat empty/null string bottleIds as valid glass selections
        const isWithoutGlass = item.withoutGlass || !item.bottleId || item.bottleId === 'null';

        if (isWithoutGlass) {
          const rawMlInput = parseFloat(item.customCapacityMl) || 0;
          pureOilVolumeNeeded = rawMlInput * qty;

          if (product.stockMl < pureOilVolumeNeeded) {
            throw new Error(`Insufficient stock for ${product.name}. Needed: ${pureOilVolumeNeeded.toFixed(1)}ml, Remaining: ${product.stockMl.toFixed(1)}ml`);
          }

          // COST = (Oil volume used * price per ml) + Standard flat alcohol price
          const totalOilCost = pureOilVolumeNeeded * product.costPerMl;
          const totalAlcoholCost = ALCOHOL_COST_PER_BOTTLE * qty;
          
          unitCost = (totalOilCost + totalAlcoholCost) / qty;
          
          // PRICE = Set manually on the UI
          unitPrice = parseFloat(item.customPrice) || 0;

          // Connect using Prisma relation syntax to avoid validation errors
          itemsToCreate.push({
            quantitySold: qty,
            priceAtSale: unitPrice,
            costAtSale: unitCost,
            product: {
              connect: { id: product.id }
            }
            // bottle connection is omitted entirely since bottleId is optional (?) in schema
          });

          // Deduct raw juice volume straight from database inventory
          await tx.product.update({
            where: { id: product.id },
            data: { stockMl: { decrement: pureOilVolumeNeeded } },
          });

          // Trigger automated low stock notification monitor for this product
          await checkAndCreateLowStockNotification(tx, { productId: product.id });

        } else {
          // --- STANDARD MODE (WITH GLASS BOTTLE) ---
          const parsedBottleId = parseInt(item.bottleId);
          if (isNaN(parsedBottleId)) {
            throw new Error(`Invalid Bottle ID received: ${item.bottleId}`);
          }

          const bottle = await tx.bottle.findUnique({ where: { id: parsedBottleId } });
          if (!bottle) throw new Error(`Bottle model setup ID ${item.bottleId} not found`);

          const totalVolumeInBatch = bottle.capacityMl * qty;
          pureOilVolumeNeeded = totalVolumeInBatch * (bottle.oilPercentage / 100);

          if (product.stockMl < pureOilVolumeNeeded) {
            throw new Error(`Insufficient stock for ${product.name}. Needed: ${pureOilVolumeNeeded.toFixed(1)}ml, Remaining: ${product.stockMl.toFixed(1)}ml`);
          }

          const totalOilCost = pureOilVolumeNeeded * product.costPerMl;
          const totalAlcoholCost = ALCOHOL_COST_PER_BOTTLE * qty;
          const totalEmptyGlassCost = bottle.bottleCost * qty;

          unitCost = (totalEmptyGlassCost + totalAlcoholCost + totalOilCost) / qty;
          unitPrice = bottle.baseRetailPrice * product.priceMultiplier;

          // Connect both product and bottle fields explicitly using relation tags
          itemsToCreate.push({
            quantitySold: qty,
            priceAtSale: unitPrice,
            costAtSale: unitCost,
            product: {
              connect: { id: product.id }
            },
            bottle: {
              connect: { id: bottle.id }
            }
          });

          await tx.product.update({
            where: { id: product.id },
            data: { stockMl: { decrement: pureOilVolumeNeeded } },
          });

          await tx.bottle.update({
            where: { id: bottle.id },
            data: { stock: { decrement: qty } },
          });

          // Trigger automated low stock notification checks for both assets
          await checkAndCreateLowStockNotification(tx, { productId: product.id, bottleId: bottle.id });
        }

        globalCartCost += (unitCost * qty);
        globalCartRevenue += (unitPrice * qty);
      }

      const finalInvoice = await tx.sale.create({
        data: {
          totalRevenue: globalCartRevenue,
          totalCost: globalCartCost,
          items: {
            create: itemsToCreate
          }
          // if your Sale model also records timestamp or cashier tracking variables, add them here
        },
        include: {
          items: { include: { product: true, bottle: true } }
        }
      });

      return finalInvoice;
    });

    return { success: true, data: JSON.parse(JSON.stringify(result)) };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

  // 2. Route to get a filtered invoice report ledger
  ipcMain.handle('sales:get-report', async (event, filters = {}) => {
    try {
      const { startDate, endDate, productId } = filters;
      let whereClause = {};

      if (startDate && endDate) {
        whereClause.createdAt = {
          gte: new Date(startDate),
          lte: new Date(endDate),
        };
      }

      if (productId) {
        whereClause.items = {
          some: { productId: parseInt(productId) }
        };
      }

      const sales = await prisma.sale.findMany({
        where: whereClause,
        include: {
          items: {
            include: { product: true, bottle: true }
          }
        },
        orderBy: { createdAt: 'desc' },
      });

      let totalRevenue = 0;
      let totalCost = 0;

      sales.forEach((sale) => {
        totalRevenue += sale.totalRevenue;
        totalCost += sale.totalCost;
      });

      return {
        success: true,
        data: {
          sales: JSON.parse(JSON.stringify(sales)),
          analytics: {
            totalRevenue,
            totalCost,
            netBenefit: totalRevenue - totalCost,
          },
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 3. Route to refund an entire cart transaction row (Safely Restores Stock Volume)
  ipcMain.handle('sales:delete', async (event, saleId) => {
    try {
      await prisma.$transaction(async (tx) => {
        const sale = await tx.sale.findUnique({
          where: { id: parseInt(saleId) },
          include: { items: { include: { bottle: true, product: true } } }
        });

        if (!sale) throw new Error('Sale invoice registry not found.');

        for (const item of sale.items) {
          let pureOilToReturn = 0;

          // SAFE REFUND: Checks if bottle metadata is null or undefined
          if (!item.bottleId || !item.bottle) {
            const ALCOHOL_COST_PER_BOTTLE = parseFloat(process.env.ALCHOHOL_STANDARD_PRICE) || 10.0;
            
            // Reverses math layout to find exact raw oil volume used originally:
            const calculatedTotalOilCost = (item.costAtSale * item.quantitySold) - (ALCOHOL_COST_PER_BOTTLE * item.quantitySold);
            pureOilToReturn = item.product.costPerMl > 0 ? (calculatedTotalOilCost / item.product.costPerMl) : 0;

            if (pureOilToReturn > 0) {
              await tx.product.update({
                where: { id: item.productId },
                data: { stockMl: { increment: pureOilToReturn } },
              });
            }
          } else {
            // Standard with-bottle stock recovery
            pureOilToReturn = (item.bottle.capacityMl * (item.bottle.oilPercentage / 100)) * item.quantitySold;

            await tx.product.update({
              where: { id: item.productId },
              data: { stockMl: { increment: pureOilToReturn } },
            });

            await tx.bottle.update({
              where: { id: item.bottleId }, // Using safe, non-null ID from query
              data: { stock: { increment: item.quantitySold } },
            });
          }
        }

        await tx.sale.delete({ where: { id: sale.id } });
      });

      return { success: true, message: 'Cart layout refunded. Materials returned to inventory stock.' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 4. Route for Chart Data
  ipcMain.handle('sales:get-top-products', async (event, limit = 5) => {
    try {
      const groupSales = await prisma.saleItem.groupBy({
        by: ['productId'],
        _sum: { quantitySold: true },
        orderBy: { _sum: { quantitySold: 'desc' } },
        take: parseInt(limit),
      });

      const topProducts = await Promise.all(
        groupSales.map(async (item) => {
          const product = await prisma.product.findUnique({
            where: { id: item.productId },
            select: { name: true, barcode: true },
          });
          return {
            name: product?.name || 'Unknown Scent',
            barcode: product?.barcode || '',
            totalUnitsSold: item._sum.quantitySold || 0,
          };
        })
      );

      return { success: true, data: topProducts };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 5. Route for Dashboard KPIs
  ipcMain.handle('sales:get-dashboard-summary', async () => {
    try {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      const endOfToday = new Date();
      endOfToday.setHours(23, 59, 59, 999);

      const todaysSales = await prisma.sale.findMany({
        where: {
          createdAt: {
            gte: startOfToday,
            lte: endOfToday,
          },
        },
        select: {
          totalRevenue: true,
          totalCost: true,
        },
      });

      let revenueToday = 0;
      let costToday = 0;

      todaysSales.forEach((sale) => {
        revenueToday += sale.totalRevenue;
        costToday += sale.totalCost;
      });

      const allTotals = await prisma.sale.aggregate({
        _sum: {
          totalRevenue: true,
          totalCost: true,
        },
      });

      const productCount = await prisma.product.count();
      const glassStockTotal = await prisma.bottle.count();

      return {
        success: true,
        data: {
          revenueToday,
          netProfitToday: revenueToday - costToday,
          totalProfit: (allTotals._sum.totalRevenue || 0) - (allTotals._sum.totalCost || 0),
          productCount,
          glassStockTotal,
          transactionCount: todaysSales.length,
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}