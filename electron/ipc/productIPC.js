// electron/ipc/productIPC.js
import { ipcMain } from 'electron';
import prisma from '../database/client.js';

export function registerProductHandlers() {
  // 1. Route to add a new product
  ipcMain.handle('products:create', async (event, productData) => {
    try {
      const newProduct = await prisma.product.create({
        data: {
          barcode: productData.barcode,
          name: productData.name,
          buyingCost: parseFloat(productData.buyingCost),
          sellingPrice: parseFloat(productData.sellingPrice),
        },
      });
      return { success: true, data: newProduct };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 2. Route to get all products (for your inventory screen)
  ipcMain.handle('products:get-all', async () => {
    try {
      const products = await prisma.product.findMany({
        orderBy: { name: 'asc' },
      });
      return { success: true, data: products };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}

