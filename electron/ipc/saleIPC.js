// electron/ipc/saleIPC.js
import { ipcMain } from 'electron';
import prisma from '../database/client.js';

export function registerSaleHandlers() {
  // 1. Route to log a new sale (takes product ID and quantity)
  ipcMain.handle('sales:log', async (event, { productId, quantitySold }) => {
    try {
      // Look up the product to get current prices for the snapshot
      const product = await prisma.product.findUnique({
        where: { id: parseInt(productId) },
      });

      if (!product) {
        return { success: false, error: 'Product not found' };
      }

      const newSale = await prisma.sale.create({
        data: {
          productId: product.id,
          quantitySold: parseInt(quantitySold),
          priceAtSale: product.sellingPrice, // Snapshot price!
          costAtSale: product.buyingCost,    // Snapshot cost!
        },
      });

      return { success: true, data: newSale };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 2. Route to get a filtered report (for Dashboard and Sales Log)
  ipcMain.handle('sales:get-report', async (event, filters = {}) => {
    try {
      const { startDate, endDate, productId } = filters;
      let whereClause = {};

      // Apply Date Filters if provided
      if (startDate && endDate) {
        whereClause.createdAt = {
          gte: new Date(startDate),
          lte: new Date(endDate),
        };
      }

      // Apply specific Product Filter if provided
      if (productId) {
        whereClause.productId = parseInt(productId);
      }

      // Fetch matching sales from SQLite
      const sales = await prisma.sale.findMany({
        where: whereClause,
        include: { product: true },
        orderBy: { createdAt: 'desc' },
      });

      // Calculate Net Benefits on the fly
      let totalRevenue = 0;
      let totalCost = 0;

      sales.forEach((sale) => {
        totalRevenue += sale.priceAtSale * sale.quantitySold;
        totalCost += sale.costAtSale * sale.quantitySold;
      });

      const netBenefit = totalRevenue - totalCost;

      return {
        success: true,
        data: {
          sales,
          analytics: {
            totalRevenue,
            totalCost,
            netBenefit,
          },
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 3. Route to delete/refund a sale entry (fixes mistakes on cashier side)
  ipcMain.handle('sales:delete', async (event, id) => {
    try {
      await prisma.sale.delete({
        where: { id: parseInt(id) },
      });
      return { success: true, message: 'Sale item removed and inventory balances updated.' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 4. Route for Chart Data: Find top performing inventory items
  ipcMain.handle('sales:get-top-products', async (event, limit = 5) => {
    try {
      // Group by productId and sum the total quantities sold
      const groupSales = await prisma.sale.groupBy({
        by: ['productId'],
        _sum: {
          quantitySold: true,
        },
        orderBy: {
          _sum: {
            quantitySold: 'desc',
          },
        },
        take: parseInt(limit),
      });

      // Populate basic product names for frontend charts
      const topProducts = await Promise.all(
        groupSales.map(async (item) => {
          const product = await prisma.product.findUnique({
            where: { id: item.productId },
            select: { name: true, barcode: true },
          });
          return {
            name: product?.name || 'Unknown Item',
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

  // 5. Route for Quick Dashboard KPIs (Today's performance snapshots)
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
      });

      let revenueToday = 0;
      let costToday = 0;
      let transactionCount = todaysSales.length;

      todaysSales.forEach((sale) => {
        revenueToday += sale.priceAtSale * sale.quantitySold;
        costToday += sale.costAtSale * sale.quantitySold;
      });

      return {
        success: true,
        data: {
          revenueToday,
          profitToday: revenueToday - costToday,
          transactionCount,
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}