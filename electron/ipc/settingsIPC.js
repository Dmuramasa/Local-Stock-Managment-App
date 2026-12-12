
import { ipcMain } from 'electron'
import prisma from '../database/client.js'

// Default settings used when a setting does not exist in the database.
const DEFAULT_SETTINGS = {
  alcohol_price_per_liter: '1200',
  default_oil_percentage: '20',
  alcohol_stock_ml: '10000'
}

/**
 * Fetch all application settings.
 * Missing settings are initialized with their default values.
 */
export async function getSettings() {
  try {
    const settings = await prisma.setting.findMany()

    const settingsMap = { ...DEFAULT_SETTINGS }

    for (const setting of settings) {
      settingsMap[setting.key] = setting.value
    }

    return settingsMap
  } catch (error) {
    console.error('Failed to fetch settings:', error.message)
    throw error
  }
}

/**
 * Register all Settings IPC handlers.
 */
export function registerSettingsHandlers() {

  // 1. Fetch all settings
  ipcMain.handle('settings:get', async () => {
    try {
      const settings = await getSettings()

      return {
        success: true,
        data: settings
      }
    } catch (error) {
      return {
        success: false,
        error: error.message
      }
    }
  })

  // 2. Save or update settings
  ipcMain.handle('settings:save', async (event, settings) => {
    try {
      if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
        return {
          success: false,
          error: 'Invalid settings data.'
        }
      }

      const allowedKeys = Object.keys(DEFAULT_SETTINGS)

      const entries = Object.entries(settings)

      for (const [key, value] of entries) {
        if (!allowedKeys.includes(key)) {
          return {
            success: false,
            error: `Invalid setting key: ${key}`
          }
        }

        if (value === null || value === undefined || !Number.isFinite(Number(value))) {
          return {
            success: false,
            error: `Invalid value for setting: ${key}`
          }
        }

        const numericValue = Number(value)

        if (numericValue < 0) {
          return {
            success: false,
            error: `${key} cannot be negative.`
          }
        }

        if (key === 'default_oil_percentage' && numericValue > 100) {
          return {
            success: false,
            error: 'Oil percentage must be between 0 and 100.'
          }
        }
      }

      // Save all submitted settings in one database transaction.
      await prisma.$transaction(
        entries.map(([key, value]) =>
          prisma.setting.upsert({
            where: { key },
            update: { value: String(value) },
            create: {
              key,
              value: String(value)
            }
          })
        )
      )

      // Return the updated settings
      const updatedSettings = await getSettings()
      console.log('Settings saved successfully:', updatedSettings)

      return {
        success: true,
        data: updatedSettings,
        message: 'Settings saved successfully.'
      }
    } catch (error) {
      console.error('Failed to save settings:', error.message)

      return {
        success: false,
        error: error.message
      }
    }
  })
}
