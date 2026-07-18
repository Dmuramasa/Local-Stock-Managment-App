// electron/ipc/saleIPC.js
import { ipcMain } from 'electron';
import prisma from '../database/client.js';
import { checkAndCreateLowStockNotification } from './notificationIPC.js';

export function registerSaleHandlers() {
  
  // 1. Route to log an entire checkout cart at once
  ipcMain.handle('sales:log', async (event, args) => {
    try {
      let cartItems = [];
      let settings = {};

      if (args && Array.isArray(args)) {
        cartItems = args;
      } else if (args && typeof args === 'object') {
        cartItems = args.cartItems || args.cart || [];
        settings = args.settings || {};
      }

      if (!cartItems || cartItems.length === 0) {
        return { success: false, error: 'Cannot process an empty cart' };
      }

      const ALCOHOL_PRICE_PER_LITER = parseFloat(settings?.alcoholPricePerLiter) || 1200.0;
      const DEFAULT_OIL_PERCENTAGE = parseFloat(settings?.defaultOilPercentage) || 20.0;
      const currentAlcoholStockMl = parseFloat(settings?.alcoholStockMl) || 10000.0;

      let totalAlcoholUsedInTransactionMl = 0;

      const result = await prisma.$transaction(async (tx) => {
        let globalCartRevenue = 0;
        let globalCartCost = 0;
        const itemsToCreate = [];

        for (const item of cartItems) {
          const product = await tx.product.findUnique({ where: { id: parseInt(item.productId) } });
          if (!product) throw new Error(`Perfume concentrate profile ID ${item.productId} not found`);

          const qty = parseInt(item.quantitySold) || 1;
          let pureOilVolumeNeeded = 0;
          let unitCost = 0;
          let unitPrice = 0;

          const isWithoutGlass = item.withoutGlass || !item.bottleId || item.bottleId === 'null';

          if (isWithoutGlass) {
            const totalCapacityMl = parseFloat(item.customCapacityMl) || 0;
            const oilRatio = DEFAULT_OIL_PERCENTAGE / 100;
            const alcoholRatio = 1 - oilRatio;

            pureOilVolumeNeeded = totalCapacityMl * oilRatio * qty;

            if (product.stockMl < pureOilVolumeNeeded) {
              throw new Error(`Insufficient stock for ${product.name}. Needed: ${pureOilVolumeNeeded.toFixed(1)}ml, Remaining: ${product.stockMl.toFixed(1)}ml`);
            }

            const calculatedAlcoholCostPerUnit = alcoholRatio * (totalCapacityMl / 1000) * ALCOHOL_PRICE_PER_LITER;
            const alcoholUsedMl = (totalCapacityMl * alcoholRatio) * qty;
            totalAlcoholUsedInTransactionMl += alcoholUsedMl;

            const totalOilCost = pureOilVolumeNeeded * product.costPerMl;
            const totalAlcoholCost = calculatedAlcoholCostPerUnit * qty;
            
            unitCost = (totalOilCost + totalAlcoholCost) / qty;
            unitPrice = parseFloat(item.customPrice) || 0;

            itemsToCreate.push({
              quantitySold: qty,
              priceAtSale: unitPrice,
              costAtSale: unitCost,
              product: { connect: { id: product.id } }
            });

            await tx.product.update({
              where: { id: product.id },
              data: { stockMl: { decrement: pureOilVolumeNeeded } },
            });

            await checkAndCreateLowStockNotification(tx, { productId: product.id });

          } else {
            const parsedBottleId = parseInt(item.bottleId);
            if (isNaN(parsedBottleId)) {
              throw new Error(`Invalid Bottle ID received: ${item.bottleId}`);
            }

            const bottle = await tx.bottle.findUnique({ where: { id: parsedBottleId } });
            if (!bottle) throw new Error(`Bottle model setup ID ${item.bottleId} not found`);

            const activeOilPercentage = bottle.oilPercentage || DEFAULT_OIL_PERCENTAGE;
            const oilRatio = activeOilPercentage / 100;
            const alcoholRatio = 1 - oilRatio;

            pureOilVolumeNeeded = (bottle.capacityMl * oilRatio) * qty;

            if (product.stockMl < pureOilVolumeNeeded) {
              throw new Error(`Insufficient stock for ${product.name}. Needed: ${pureOilVolumeNeeded.toFixed(1)}ml, Remaining: ${product.stockMl.toFixed(1)}ml`);
            }

            const calculatedAlcoholCostPerUnit = alcoholRatio * (bottle.capacityMl / 1000) * ALCOHOL_PRICE_PER_LITER;
            const alcoholUsedMl = (bottle.capacityMl * alcoholRatio) * qty;
            totalAlcoholUsedInTransactionMl += alcoholUsedMl;

            const totalOilCost = pureOilVolumeNeeded * product.costPerMl;
            const totalAlcoholCost = calculatedAlcoholCostPerUnit * qty;
            const totalEmptyGlassCost = bottle.bottleCost * qty;

            unitCost = (totalEmptyGlassCost + totalAlcoholCost + totalOilCost) / qty;
            unitPrice = bottle.baseRetailPrice * product.priceMultiplier;

            itemsToCreate.push({
              quantitySold: qty,
              priceAtSale: unitPrice,
              costAtSale: unitCost,
              product: { connect: { id: product.id } },
              bottle: { connect: { id: bottle.id } }
            });

            await tx.product.update({
              where: { id: product.id },
              data: { stockMl: { decrement: pureOilVolumeNeeded } },
            });

            await tx.bottle.update({
              where: { id: bottle.id },
              data: { stock: { decrement: qty } },
            });

            await checkAndCreateLowStockNotification(tx, { productId: product.id, bottleId: bottle.id });
          }

          globalCartCost += (unitCost * qty);
          globalCartRevenue += (unitPrice * qty);
        }

        const finalInvoice = await tx.sale.create({
          data: {
            totalRevenue: globalCartRevenue,
            totalCost: globalCartCost,
            items: { create: itemsToCreate }
          },
          include: {
            items: { include: { product: true, bottle: true } }
          }
        });

        const remainingAlcoholStock = currentAlcoholStockMl - totalAlcoholUsedInTransactionMl;

        if (remainingAlcoholStock < 300) {
          await tx.notification.create({
            data: {
              type: 'LOW_STOCK',
              message: `⚠️ Critical: Bulk Alcohol stock is extremely low! Remaining: ${remainingAlcoholStock.toFixed(0)} ml (Minimum threshold: 300 ml).`,
              isRead: false 
            }
          });
        }

        return {
          ...finalInvoice,
          totalAlcoholUsedMl: parseFloat(totalAlcoholUsedInTransactionMl.toFixed(1))
        };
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
          items: { include: { product: true, bottle: true } }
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

  // 3. Route to refund an entire transaction row (Safely Restores Stock Volume)
  ipcMain.handle('sales:delete', async (event, args) => {
    try {
      const saleId = args?.saleId || args;
      const settings = args?.settings || {};

      if (!saleId) {
        return { success: false, error: 'Missing Sale ID parameter for processing deletion' };
      }

      const ALCOHOL_PRICE_PER_LITER = parseFloat(settings?.alcoholPricePerLiter) || 1200.0;
      const DEFAULT_OIL_PERCENTAGE = parseFloat(settings?.defaultOilPercentage) || 20.0;

      let totalAlcoholToRefundMl = 0;

      await prisma.$transaction(async (tx) => {
        const sale = await tx.sale.findUnique({
          where: { id: parseInt(saleId) },
          include: { items: { include: { bottle: true, product: true } } }
        });

        if (!sale) throw new Error('Sale invoice registry not found.');

        for (const item of sale.items) {
          let pureOilToReturn = 0;
          let itemAlcoholToReturnMl = 0;

          const isWithoutGlass = !item.bottleId || !item.bottle;

          if (isWithoutGlass) {
            const oilRatio = DEFAULT_OIL_PERCENTAGE / 100;
            const alcoholRatio = 1 - oilRatio;
            
            const costOfOilPerMlInBlend = oilRatio * item.product.costPerMl;
            const costOfAlcoholPerMlInBlend = alcoholRatio * (ALCOHOL_PRICE_PER_LITER / 1000);
            const totalCostPerMlOfBlend = costOfOilPerMlInBlend + costOfAlcoholPerMlInBlend;

            const totalCapacityMlRefunded = totalCostPerMlOfBlend > 0 ? (item.costAtSale / totalCostPerMlOfBlend) : 0;

            pureOilToReturn = totalCapacityMlRefunded * oilRatio * item.quantitySold;
            itemAlcoholToReturnMl = totalCapacityMlRefunded * alcoholRatio * item.quantitySold;

            if (pureOilToReturn > 0) {
              await tx.product.update({
                where: { id: item.productId },
                data: { stockMl: { increment: pureOilToReturn } },
              });
            }
          } else {
            const activeOilPercentage = item.bottle.oilPercentage || DEFAULT_OIL_PERCENTAGE;
            const oilRatio = activeOilPercentage / 100;
            const alcoholRatio = 1 - oilRatio;

            pureOilToReturn = (item.bottle.capacityMl * oilRatio) * item.quantitySold;
            itemAlcoholToReturnMl = (item.bottle.capacityMl * alcoholRatio) * item.quantitySold;

            await tx.product.update({
              where: { id: item.productId },
              data: { stockMl: { increment: pureOilToReturn } },
            });

            await tx.bottle.update({
              where: { id: item.bottleId }, 
              data: { stock: { increment: item.quantitySold } },
            });
          }

          totalAlcoholToRefundMl += itemAlcoholToReturnMl;
        }

        await tx.sale.delete({ where: { id: sale.id } });
      });

      return { 
        success: true, 
        message: 'Sale refunded successfully. Materials returned to inventory.',
        refundedAlcoholMl: parseFloat(totalAlcoholToRefundMl.toFixed(1))
      };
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
            select: { name: true },
          });
          return {
            name: product?.name || 'Unknown Scent',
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