// electron/ipc/saleIPC.js
import { ipcMain } from 'electron';
import prisma from '../database/client.js';

export function registerSaleHandlers() {
  
  // 1. Route to log an entire checkout cart at once
  ipcMain.handle('sales:log', async (event, cartItems) => {
    try {
      // Expecting cartItems array format: [{ productId: 1, bottleId: 2, quantitySold: 2 }, ...]
      if (!cartItems || cartItems.length === 0) {
        return { success: false, error: 'Cannot process an empty cart' };
      }

      // Execute everything inside a transaction so stock and invoices match perfectly
      const result = await prisma.$transaction(async (tx) => {
        let globalCartRevenue = 0;
        let globalCartCost = 0;
        const itemsToCreate = [];

        for (const item of cartItems) {
          const product = await tx.product.findUnique({ where: { id: parseInt(item.productId) } });
          const bottle = await tx.bottle.findUnique({ where: { id: parseInt(item.bottleId) } });

          if (!product) throw new Error(`Perfume concentrate profile ID ${item.productId} not found`);
          if (!bottle) throw new Error(`Bottle model setup ID ${item.bottleId} not found`);

          const qty = parseInt(item.quantitySold) || 1;

          // --- PERFUME MIX LABORATORY MATH CALCULATION ENGINE ---
          const totalVolumeInBatch = bottle.capacityMl * qty;
          const pureOilVolumeNeeded = totalVolumeInBatch * (bottle.oilPercentage / 100);
          const alcoholVolumeNeeded = totalVolumeInBatch - pureOilVolumeNeeded;

          // Check inventory levels before mixing
          if (product.stockMl < pureOilVolumeNeeded) {
            throw new Error(`Insufficient stock for ${product.name}. Needed: ${pureOilVolumeNeeded.toFixed(1)}ml, Remaining: ${product.stockMl.toFixed(1)}ml`);
          }

          // Fixed alcohol cost per bottle to match the store margin model
          const ALCOHOL_COST_PER_BOTTLE = parseFloat(process.env.ALCHOHOL_STANDARD_PRICE) || 10.0;

          const totalOilCost = pureOilVolumeNeeded * product.costPerMl;
          const totalAlcoholCost = ALCOHOL_COST_PER_BOTTLE * qty;
          const totalEmptyGlassCost = bottle.bottleCost * qty;

          // Unit financial snapshots for this specific line item
          const unitCost = (totalEmptyGlassCost + totalAlcoholCost + totalOilCost) / qty;
          const unitPrice = bottle.baseRetailPrice * product.priceMultiplier;

          // Increment totals for the parent invoice record
          globalCartCost += (unitCost * qty);
          globalCartRevenue += (unitPrice * qty);

          // Build item creation payload array
          itemsToCreate.push({
            productId: product.id,
            bottleId: bottle.id,
            quantitySold: qty,
            priceAtSale: unitPrice,
            costAtSale: unitCost,
          });

          // Deduct the mixed perfume fluid out of stock levels
          await tx.product.update({
            where: { id: product.id },
            data: { stockMl: { decrement: pureOilVolumeNeeded } },
          });

          // Deduct the sold physical bottles from bottle inventory
          await tx.bottle.update({
            where: { id: bottle.id },
            data: { stock: { decrement: qty } },
          });
        }

        // --- THE ATOMIC CREATE STEP ---
        // This registers the master invoice and branches out the nested SaleItem rows simultaneously
        const finalInvoice = await tx.sale.create({
          data: {
            totalRevenue: globalCartRevenue,
            totalCost: globalCartCost,
            items: {
              create: itemsToCreate // Injects records straight down to the SaleItem table
            }
          },
          include: {
            items: { include: { product: true, bottle: true } }
          }
        });

        return finalInvoice;
      });

      return { success: true, data: result };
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

      // Deep cross-reference match to see if the target oil product was chosen inside the cart array lines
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
          sales,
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
          include: { items: { include: { bottle: true } } }
        });

        if (!sale) throw new Error('Sale invoice registry not found.');

        // Loop through all items inside the invoice cart and calculate the exact fluid to put back
        for (const item of sale.items) {
          const pureOilToReturn = (item.bottle.capacityMl * (item.bottle.oilPercentage / 100)) * item.quantitySold;

          await tx.product.update({
            where: { id: item.productId },
            data: { stockMl: { increment: pureOilToReturn } },
          });

          await tx.bottle.update({
            where: { id: item.bottleId },
            data: { stock: { increment: item.quantitySold } },
          });
        }

        // OnDelete: Cascade rule in your schema handles dropping the sub item lines automatically
        await tx.sale.delete({ where: { id: sale.id } });
      });

      return { success: true, message: 'Cart layout refunded. Materials returned to inventory stock.' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 4. Route for Chart Data: Find top-performing scents based on cart sales
  ipcMain.handle('sales:get-top-products', async (event, limit = 5) => {
    try {
      // Group items via the SaleItem structural definition table directly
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

  // 5. Route for Dashboard KPIs (Today's global structural calculations)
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