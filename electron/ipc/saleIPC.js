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
}

