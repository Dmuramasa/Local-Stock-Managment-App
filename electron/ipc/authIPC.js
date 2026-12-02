// src/main/ipc/authIPC.js
import { ipcMain } from 'electron'
import bcrypt from 'bcryptjs'
import pkg from '@prisma/client';
const { PrismaClient } = pkg;

const prisma = new PrismaClient()

/**
 * Silent boot function: seeds the database with default 
 * credentials (admin / admin123) if it is entirely blank.
 */
async function ensureDefaultUser() {
  try {
    const userCount = await prisma.user.count()
    if (userCount === 0) {
      console.log('Database empty. Seeding default credentials: admin / admin123')
      const defaultPasswordHash = await bcrypt.hash('admin123', 10)
      
      await prisma.user.create({
        data: {
          username: 'admin',
          password: defaultPasswordHash
        }
      })
    }
  } catch (error) {
    console.error('Error handling default user check:', error)
  }
}

export function registerAuthHandlers() {
  
  // 1. LOGIN HANDLER (Checks & seeds defaults automatically before checking input)
  ipcMain.handle('auth:login', async (event, { username, password }) => {
    try {
      // Run the check to make sure the app has an account configured
      await ensureDefaultUser()

      const user = await prisma.user.findFirst()
      if (!user) {
        return { success: false, message: 'No master account found in system.' }
      }

      // Check username match
      if (user.username !== username.trim()) {
        return { success: false, message: 'Incorrect username.' }
      }

      // Compare password input string with database hashed string
      const isMatch = await bcrypt.compare(password, user.password)
      if (!isMatch) {
        return { success: false, message: 'Incorrect password.' }
      }

      return {
        success: true,
        user: JSON.parse(JSON.stringify({ id: user.id, username: user.username }))
      }
    } catch (error) {
      console.error('Database login match exception:', error)
      return { success: false, message: 'Database authentication check failed.' }
    }
  })

  // 2. CHANGE CREDENTIALS HANDLER (Updates username, password, or both)
  ipcMain.handle('auth:update-credentials', async (event, { newUsername, newPassword }) => {
    try {
      const user = await prisma.user.findFirst()
      if (!user) {
        return { success: false, message: 'No profile record exists to update.' }
      }

      const updateData = {}
      
      // If a new username is given, append it
      if (newUsername && newUsername.trim() !== '') {
        updateData.username = newUsername.trim()
      }

      // If a new password is given, hash it first before appending
      if (newPassword && newPassword.trim() !== '') {
        const saltRounds = 10
        updateData.password = await bcrypt.hash(newPassword, saltRounds)
      }

      // If nothing was provided to update, cancel the transaction early
      if (Object.keys(updateData).length === 0) {
        return { success: false, message: 'No new credential updates specified.' }
      }

      // Save changes down into the matching row ID
      await prisma.user.update({
        where: { id: user.id },
        data: updateData
      })

      return { success: true, message: 'Credentials updated successfully!' }
    } catch (error) {
      console.error('Profile adjustment error:', error)
      if (error.code === 'P2002') {
        return { success: false, message: 'This username is already taken.' }
      }
      return { success: false, message: 'Failed to save updated profile details.' }
    }
  })
}