// electron/ipc/bottleIPC.js
import { ipcMain } from 'electron'
import prisma from '../database/client.js'

export function registerBottleHandlers() {
  // 1. Route to create a new bottle configuration
  ipcMain.removeHandler && ipcMain.removeHandler('bottles:create')
  ipcMain.handle('bottles:create', async (event, bottleData) => {
    try {
      const newBottle = await prisma.bottle.create({
        data: {
          name: bottleData.name,
          capacityMl: parseInt(bottleData.capacityMl),
          oilPercentage: parseFloat(bottleData.oilPercentage) || 35.0, // Default 35% concentration
          bottleCost: parseFloat(bottleData.bottleCost),
          baseRetailPrice: parseFloat(bottleData.baseRetailPrice),
          stock: parseInt(bottleData.stock) || 0,
          imagePath: bottleData.imagePath || null
        }
      })
      return { success: true, data: JSON.parse(JSON.stringify(newBottle)) }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  // 2. Route to get bottles with an optional capacity filter
  ipcMain.removeHandler && ipcMain.removeHandler('bottles:get-all')
  ipcMain.handle('bottles:get-all', async (event, filterOptions = {}) => {
    try {
      const { capacity } = filterOptions
      const whereClause = {}

      // Filter by a specific glass size if passed from frontend
      if (capacity !== undefined && capacity !== null && capacity !== '') {
        whereClause.capacityMl = parseInt(capacity)
      }

      const bottles = await prisma.bottle.findMany({
        where: whereClause,
        orderBy: { capacityMl: 'asc' }
      })

      // console.log('Retrieved bottles:', bottles); // Debugging log

      return { success: true, data: JSON.parse(JSON.stringify(bottles)) }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  // 3. Route to get a single bottle profile by ID
  ipcMain.removeHandler && ipcMain.removeHandler('bottles:get-one')
  ipcMain.handle('bottles:get-one', async (event, id) => {
    try {
      const bottle = await prisma.bottle.findUnique({
        where: { id: parseInt(id) }
      })

      if (!bottle) {
        return { success: false, error: 'Glass configuration not found.' }
      }
      return { success: true, data: JSON.parse(JSON.stringify(bottle)) }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  // 4. Route to update bottle details (prices, oil ratio specs, etc.)
  ipcMain.removeHandler && ipcMain.removeHandler('bottles:update')
  ipcMain.handle('bottles:update', async (event, { id, updateData }) => {
    try {
      const updatedBottle = await prisma.bottle.update({
        where: { id: parseInt(id) },
        data: {
          name: updateData.name,
          capacityMl: updateData.capacityMl ? parseInt(updateData.capacityMl) : undefined,
          oilPercentage: updateData.oilPercentage
            ? parseFloat(updateData.oilPercentage)
            : undefined,
          bottleCost: updateData.bottleCost ? parseFloat(updateData.bottleCost) : undefined,
          baseRetailPrice: updateData.baseRetailPrice
            ? parseFloat(updateData.baseRetailPrice)
            : undefined,
          stock: updateData.stock !== undefined ? parseInt(updateData.stock) : undefined,
          imagePath: updateData.imagePath !== undefined ? updateData.imagePath : undefined
        }
      })
      return { success: true, data: JSON.parse(JSON.stringify(updatedBottle)) }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  // 5. Route to delete a bottle configuration completely
  ipcMain.removeHandler && ipcMain.removeHandler('bottles:delete')
  ipcMain.handle('bottles:delete', async (event, id) => {
    try {
      await prisma.bottle.delete({
        where: { id: parseInt(id) }
      })
      return { success: true, message: 'Bottle configuration deleted successfully.' }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })
}
