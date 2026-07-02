// electron/ipc/productIPC.js
import { ipcMain } from 'electron';
import prisma from '../database/client.js';

export function registerProductHandlers() {
  
  // 1. Route to add a new raw perfume oil concentrate
  ipcMain.removeHandler && ipcMain.removeHandler('products:create')
  ipcMain.handle('products:create', async (event, productData) => {
    try {
      const newProduct = await prisma.product.create({
        data: {
          barcode: productData.barcode,
          name: productData.name,
          costPerMl: parseFloat(productData.costPerMl),
          priceMultiplier: parseInt(productData.priceMultiplier) || 1, // X1, X2, X3
          stockMl: parseFloat(productData.stockMl) || 0.0,
        },
      });
      return { success: true, data: newProduct };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 2. Route to get products with optional search and multiplier filtering
  ipcMain.removeHandler && ipcMain.removeHandler('products:get-all')
  ipcMain.handle('products:get-all', async (event, filterOptions = {}) => {
    try {
      const { search, priceMax, multiplier } = filterOptions;
      const whereClause = {};

      if (search) {
        whereClause.name = { contains: String(search), mode: 'insensitive' };
      }

      if (priceMax !== undefined && priceMax !== null && priceMax !== '') {
        whereClause.costPerMl = { lte: parseFloat(priceMax) };
      }

      if (multiplier !== undefined && multiplier !== null && multiplier !== '') {
        whereClause.priceMultiplier = parseInt(multiplier);
      }

      const products = await prisma.product.findMany({
        where: whereClause,
        orderBy: { name: 'asc' },
      });

      return { success: true, data: products };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 3. Route to get a single oil profile by ID or Barcode
  ipcMain.removeHandler && ipcMain.removeHandler('products:get-one')
  ipcMain.handle('products:get-one', async (event, lookupData) => {
    try {
      const { id, barcode } = lookupData;
      const product = await prisma.product.findFirst({
        where: {
          OR: [
            id ? { id: parseInt(id) } : undefined,
            barcode ? { barcode: barcode } : undefined,
          ].filter(Boolean),
        },
      });

      if (!product) {
        return { success: false, error: 'Perfume concentrate not found.' };
      }
      return { success: true, data: product };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 4. Route to update an oil variant (e.g., refilling liquid stock or changing tier)
  ipcMain.removeHandler && ipcMain.removeHandler('products:update')
  ipcMain.handle('products:update', async (event, { id, updateData }) => {
    try {
      const updatedProduct = await prisma.product.update({
        where: { id: parseInt(id) },
        data: {
          barcode: updateData.barcode,
          name: updateData.name,
          costPerMl: updateData.costPerMl ? parseFloat(updateData.costPerMl) : undefined,
          priceMultiplier: updateData.priceMultiplier ? parseInt(updateData.priceMultiplier) : undefined,
          stockMl: updateData.stockMl ? parseFloat(updateData.stockMl) : undefined,
        },
      });
      return { success: true, data: updatedProduct };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 5. Route to delete an oil from inventory entirely
  ipcMain.removeHandler && ipcMain.removeHandler('products:delete')
  ipcMain.handle('products:delete', async (event, id) => {
    try {
      await prisma.product.delete({
        where: { id: parseInt(id) },
      });
      return { success: true, message: 'Perfume profile deleted successfully.' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}