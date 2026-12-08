import { ipcMain } from 'electron'
import prisma from '../database/client.js'

// Helper function to safely serialize everything passing through the IPC wire
const safeReply = (data) => JSON.parse(JSON.stringify(data))

export function registerCategoryHandlers() {
  // 1. Create a new category
  ipcMain.removeHandler && ipcMain.removeHandler('categories:create')
  ipcMain.handle('categories:create', async (event, categoryData) => {
    try {
      const newCategory = await prisma.category.create({
        data: {
          name: categoryData.name,
          color: categoryData.color || '#3b82f6'
        }
      })

      // Explicitly serialize using the safe helper
      return safeReply({ success: true, data: newCategory })
    } catch (error) {
      // Create a clean, un-clonable primitive string fallback
      return { success: false, error: String(error.message || error) }
    }
  })

  // 2. Get all categories
  ipcMain.removeHandler && ipcMain.removeHandler('categories:get-all')
  ipcMain.handle('categories:get-all', async (event) => {
    try {
      const categories = await prisma.category.findMany({
        orderBy: { name: 'asc' }
      })

      // console.log('Retrieved categories:', categories); // Debugging log
      return safeReply({ success: true, data: categories })
    } catch (error) {
      return { success: false, error: String(error.message || error) }
    }
  })

  // 3. Get a single category with its products
  ipcMain.removeHandler && ipcMain.removeHandler('categories:get-one')
  ipcMain.handle('categories:get-one', async (event, id) => {
    try {
      const category = await prisma.category.findUnique({
        where: { id: parseInt(id) },
        include: { products: true }
      })

      if (!category) {
        return { success: false, error: 'Category not found.' }
      }
      return safeReply({ success: true, data: category })
    } catch (error) {
      return { success: false, error: String(error.message || error) }
    }
  })

  // 4. Update a category
  ipcMain.removeHandler && ipcMain.removeHandler('categories:update')
  ipcMain.handle('categories:update', async (event, { id, updateData }) => {
    try {
      const updatedCategory = await prisma.category.update({
        where: { id: parseInt(id) },
        data: {
          name: updateData.name,
          color: updateData.color
        }
      })
      return safeReply({ success: true, data: updatedCategory })
    } catch (error) {
      return { success: false, error: String(error.message || error) }
    }
  })

  // 5. Delete a category
  ipcMain.removeHandler && ipcMain.removeHandler('categories:delete')
  ipcMain.handle('categories:delete', async (event, id) => {
    try {
      await prisma.category.delete({
        where: { id: parseInt(id) }
      })
      return { success: true, message: 'Category deleted successfully.' }
    } catch (error) {
      return { success: false, error: String(error.message || error) }
    }
  })
}
