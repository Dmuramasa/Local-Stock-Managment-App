// electron/ipc/notificationIPC.js
import { ipcMain } from 'electron';
import prisma from '../database/client.js';

/**
 * Low-stock monitoring thresholds
 */
const PRODUCT_THRESHOLD_ML = 30;
const BOTTLE_THRESHOLD_PCS = 5;

/**
 * Checks stock levels inside a Prisma transaction and logs a new 
 * notification if stock is critically low. Ignores duplicates.
 */
export async function checkAndCreateLowStockNotification(tx, { productId, bottleId }) {
  try {
    if (productId) {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (product && product.stockMl < PRODUCT_THRESHOLD_ML) {
        const message = product.stockMl <= 0 
          ? `CRITICAL: Perfume oil "${product.name}" is out of stock (0 ml remaining).`
          : `WARNING: Perfume oil "${product.name}" is running low (${product.stockMl.toFixed(0)} ml remaining).`;

        // Only create if a similar unread notification doesn't exist
        const existing = await tx.notification.findFirst({
          where: { productId, isRead: false }
        });

        if (!existing) {
          await tx.notification.create({
            data: {
              type: 'LOW_STOCK_PRODUCT',
              message,
              productId
            }
          });
        }
      }
    }

    if (bottleId) {
      const bottle = await tx.bottle.findUnique({ where: { id: bottleId } });
      if (bottle && bottle.stock < BOTTLE_THRESHOLD_PCS) {
        const message = bottle.stock <= 0
          ? `CRITICAL: Glass bottle "${bottle.name} (${bottle.capacityMl}ml)" is out of stock.`
          : `WARNING: Glass bottle "${bottle.name} (${bottle.capacityMl}ml)" is running low (${bottle.stock} remaining).`;

        const existing = await tx.notification.findFirst({
          where: { bottleId, isRead: false }
        });

        if (!existing) {
          await tx.notification.create({
            data: {
              type: 'LOW_STOCK_BOTTLE',
              message,
              bottleId
            }
          });
        }
      }
    }
  } catch (err) {
    console.error("Failed to process stock check notification:", err.message);
  }
}

/**
 * Register all Notification CRUD routes
 */
export function registerNotificationHandlers() {
  
  // 1. Fetch unread or all notifications
  ipcMain.handle('notifications:get', async (event, includeRead = false) => {
    try {
      const notifications = await prisma.notification.findMany({
        where: includeRead ? {} : { isRead: false },
        orderBy: { createdAt: 'desc' }
      });
      return { success: true, data: notifications };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 2. Mark a notification as read
  ipcMain.handle('notifications:read', async (event, id) => {
    try {
      const updated = await prisma.notification.update({
        where: { id: parseInt(id) },
        data: { isRead: true }
      });
      return { success: true, data: updated };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 3. Mark all notifications as read
  ipcMain.handle('notifications:read-all', async () => {
    try {
      await prisma.notification.updateMany({
        where: { isRead: false },
        data: { isRead: true }
      });
      return { success: true, message: 'All notifications cleared.' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 4. Delete a notification
  ipcMain.handle('notifications:delete', async (event, id) => {
    try {
      await prisma.notification.delete({
        where: { id: parseInt(id) }
      });
      return { success: true, message: 'Notification removed.' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}