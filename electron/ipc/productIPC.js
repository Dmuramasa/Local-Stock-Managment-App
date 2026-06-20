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

  // 3. Route to get a single product by ID or Barcode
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
        return { success: false, error: 'Product not found.' };
      }
      return { success: true, data: product };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 4. Route to update an existing product
  ipcMain.handle('products:update', async (event, { id, updateData }) => {
    try {
      const updatedProduct = await prisma.product.update({
        where: { id: parseInt(id) },
        data: {
          barcode: updateData.barcode,
          name: updateData.name,
          buyingCost: updateData.buyingCost ? parseFloat(updateData.buyingCost) : undefined,
          sellingPrice: updateData.sellingPrice ? parseFloat(updateData.sellingPrice) : undefined,
        },
      });
      return { success: true, data: updatedProduct };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 5. Route to delete a product from inventory
  ipcMain.handle('products:delete', async (event, id) => {
    try {
      await prisma.product.delete({
        where: { id: parseInt(id) },
      });
      return { success: true, message: 'Product deleted successfully.' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}