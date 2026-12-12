
<script setup>
import { ref, onActivated } from 'vue'
import { useI18n } from 'vue-i18n'
import { BookOpen, Check, FlaskConical, Save, Droplets } from 'lucide-vue-next'

const { t } = useI18n()

// Default settings
const DEFAULT_SETTINGS = {
  alcoholPricePerLiter: 1200,
  defaultOilPercentage: 20,
  alcoholStockMl: 10000
}

// Local cache keys
const CACHE_KEYS = {
  alcoholPricePerLiter: 'setting_alcohol_price',
  defaultOilPercentage: 'setting_oil_percentage',
  alcoholStockMl: 'setting_alcohol_stock'
}

// Reactive state
const alcoholPricePerLiter = ref(DEFAULT_SETTINGS.alcoholPricePerLiter)
const defaultOilPercentage = ref(DEFAULT_SETTINGS.defaultOilPercentage)
const alcoholStockMl = ref(DEFAULT_SETTINGS.alcoholStockMl)

const alertInfo = ref('')
const isSaving = ref(false)
const isLoading = ref(false)

// Snapshot of the last database values.
// Used to avoid overwriting unchanged settings.
const originalSettings = ref({ ...DEFAULT_SETTINGS })

// Safely parse numeric values
const parseSetting = (value, fallback) => {
  if (value === null || value === undefined || value === '') {
    return fallback
  }

  const parsed = Number(value)

  return Number.isFinite(parsed) ? parsed : fallback
}

// Current values from Vue state
const getCurrentSettings = () => ({
  alcoholPricePerLiter: parseSetting(
    alcoholPricePerLiter.value,
    DEFAULT_SETTINGS.alcoholPricePerLiter
  ),

  defaultOilPercentage: parseSetting(
    defaultOilPercentage.value,
    DEFAULT_SETTINGS.defaultOilPercentage
  ),

  alcoholStockMl: parseSetting(
    alcoholStockMl.value,
    DEFAULT_SETTINGS.alcoholStockMl
  )
})

// Update Vue state
const applySettings = (settings) => {
  alcoholPricePerLiter.value = settings.alcoholPricePerLiter
  defaultOilPercentage.value = settings.defaultOilPercentage
  alcoholStockMl.value = settings.alcoholStockMl
}

// Update localStorage cache
const updateLocalCache = (settings) => {
  Object.entries(settings).forEach(([key, value]) => {
    localStorage.setItem(
      CACHE_KEYS[key],
      String(value)
    )
  })
}

// Load cached values immediately
const loadLocalCache = () => {
  const cachedSettings = {
    alcoholPricePerLiter: parseSetting(
      localStorage.getItem(CACHE_KEYS.alcoholPricePerLiter),
      DEFAULT_SETTINGS.alcoholPricePerLiter
    ),

    defaultOilPercentage: parseSetting(
      localStorage.getItem(CACHE_KEYS.defaultOilPercentage),
      DEFAULT_SETTINGS.defaultOilPercentage
    ),

    alcoholStockMl: parseSetting(
      localStorage.getItem(CACHE_KEYS.alcoholStockMl),
      DEFAULT_SETTINGS.alcoholStockMl
    )
  }

  applySettings(cachedSettings)
}

// Fetch authoritative settings from SQLite
const loadSettings = async () => {
  // Show cached values first for a fast UI
  loadLocalCache()

  isLoading.value = true

  try {
    const response = await window.api.getSettings()
    console.log('Database settings response:', response)

    if (!response?.success) {
      throw new Error(response?.error || 'Could not load database settings')
    }

    const data = response.data || {}

    const databaseSettings = {
      alcoholPricePerLiter: parseSetting(
        data.alcohol_price_per_liter,
        DEFAULT_SETTINGS.alcoholPricePerLiter
      ),

      defaultOilPercentage: parseSetting(
        data.default_oil_percentage,
        DEFAULT_SETTINGS.defaultOilPercentage
      ),

      alcoholStockMl: parseSetting(
        data.alcohol_stock_ml,
        DEFAULT_SETTINGS.alcoholStockMl
      )
    }

    // Database wins over local cache
    applySettings(databaseSettings)

    // Refresh cache with database values
    updateLocalCache(databaseSettings)

    // Remember the latest database state
    originalSettings.value = { ...databaseSettings }

  } catch (error) {
    console.error('Settings loading error:', error)

    // Cached values remain available if database loading fails
    triggerToast(
      'Could not refresh settings from database. Showing cached values.'
    )
  } finally {
    isLoading.value = false
  }
}

// Save changed settings to SQLite
const saveSettings = async () => {
  if (isSaving.value) return

  const current = getCurrentSettings()

  // Validate values
  if (
    current.alcoholPricePerLiter < 0 ||
    current.alcoholStockMl < 0 ||
    current.defaultOilPercentage < 0 ||
    current.defaultOilPercentage > 100
  ) {
    triggerToast('Please enter valid settings values.')
    return
  }

  // Only submit values that actually changed
  const changedSettings = {}

  Object.keys(current).forEach((key) => {
    if (current[key] !== originalSettings.value[key]) {
      changedSettings[key] = current[key]
    }
  })

  if (Object.keys(changedSettings).length === 0) {
    triggerToast('No changes to save.')
    return
  }

  isSaving.value = true

  try {
    // Save to database FIRST
    const response = await window.api.saveSettings(
      changedSettings
    )

    console.log('Settings save response:', response)

    if (!response?.success) {
      throw new Error(response?.error || 'Could not save settings')
    }

    // Only update cache after database confirms success
    updateLocalCache(changedSettings)

    // Update original snapshot
    originalSettings.value = {
      ...originalSettings.value,
      ...changedSettings
    }

    // Normalize reactive state
    applySettings(current)

    triggerToast(
      t(
        'settings.toastSuccess',
        'Configurations and stock updated successfully!'
      )
    )

  } catch (error) {
    console.error('Settings save error:', error)

    triggerToast(
      error.message || 'Could not save settings.'
    )
  } finally {
    isSaving.value = false
  }
}

const triggerToast = (msg) => {
  alertInfo.value = msg

  setTimeout(() => {
    alertInfo.value = ''
  }, 3000)
}

// Refresh when the view becomes active
onActivated(() => {
  loadSettings()
})
</script>


<template>
  <div class="catalog-container">
    <header class="catalog-header">
      <div>
        <h1 class="header-title">{{ t('settings.pageTitle', 'System Settings') }}</h1>
        <p class="header-subtitle">
          {{ t('settings.pageSubtitle', 'Configure calculations, variables, and bulk liquids.') }}
        </p>
      </div>
     <button
      type="button"
      class="btn btn-action-save"
      :disabled="isSaving || isLoading"
      @click="saveSettings"
    >
      <Save v-if="!isSaving" :size="16" aria-hidden="true" />
      {{ isSaving ? 'Saving...' : t('settings.saveConfig', 'Save Configurations') }}
    </button>
    </header>

    <transition name="fade">
      <div v-if="alertInfo" class="toast-alert">
        <span class="alert-icon"><Check :size="12" aria-hidden="true" /></span>
        {{ alertInfo }}
      </div>
    </transition>

    <div class="catalog-workspace">
      <div class="settings-grid">
        <!-- Formulation & Pricing Configuration Card -->
        <div class="settings-card">
          <h3 class="card-title">
            <FlaskConical :size="16" aria-hidden="true" />
            {{ t('settings.formulationParams', 'Formulation Parameters') }}
          </h3>

          <div class="form-group">
            <label for="alcohol-price">{{
              t('settings.alcoholPrice', 'Base Alcohol Cost (per Liter)')
            }}</label>
            <div class="input-prefix-wrapper">
              <input
                id="alcohol-price"
                v-model.number="alcoholPricePerLiter"
                type="number"
                step="0.01"
                class="form-control-input"
              />
              <span class="input-suffix">DA</span>
            </div>
          </div>

          <div class="form-group">
            <label for="oil-percentage">{{
              t('settings.oilPercentage', 'Default Oil Concentration')
            }}</label>
            <div class="input-prefix-wrapper">
              <input
                id="oil-percentage"
                v-model.number="defaultOilPercentage"
                type="number"
                step="1"
                min="0"
                max="100"
                class="form-control-input"
              />
              <span class="input-suffix">%</span>
            </div>
          </div>

          <!-- Alcohol Stock Tracking Interface (in ml) -->
          <div class="form-group stock-boundary">
            <label for="alcohol-stock" class="highlight-label"
              >
              <Droplets :size="15" aria-hidden="true" />
              {{ t('settings.alcoholStock', 'Alcohol Stock Inventory') }}</label
            >
            <div class="input-prefix-wrapper">
              <input
                id="alcohol-stock"
                v-model.number="alcoholStockMl"
                type="number"
                step="50"
                min="0"
                class="form-control-input stock-input"
              />
              <span class="input-suffix">ml</span>
            </div>
            <p class="field-help">
              {{
                t(
                  'settings.stockHelp',
                  'Your bulk alcohol reserve in milliliters. Sales will automatically subtract from this amount.'
                )
              }}
            </p>
          </div>
        </div>

        <!-- Dynamic Math Preview Sandbox Card -->
        <div class="settings-card explanation-card">
          <h3 class="card-title">
            <BookOpen :size="16" aria-hidden="true" />
            {{ t('settings.mathEngine', 'Active Math Engine Logic') }}
          </h3>
          <div class="formula-block">
            <div class="formula-preview-calculation">
              <p class="preview-title">
                {{ t('settings.sandboxTitle', 'Quick Formula Sandbox (100ml Bottle Preview):') }}
              </p>
              <ul>
                <li>
                  {{ t('settings.oilVolume', 'Oil Volume') }}:
                  <b>{{ (100 * (defaultOilPercentage / 100)).toFixed(1) }} ml</b> ({{
                    defaultOilPercentage
                  }}%)
                </li>
                <li>
                  {{ t('settings.alcoholVolume', 'Alcohol Volume') }}:
                  <b>{{ (100 * (1 - defaultOilPercentage / 100)).toFixed(1) }} ml</b> ({{
                    100 - defaultOilPercentage
                  }}%)
                </li>
                <li>
                  {{ t('settings.alcoholCostFraction', 'Calculated Alcohol Fraction Cost') }}:
                  <span class="text-accent"
                    ><b
                      >{{
                        (
                          (1 - defaultOilPercentage / 100) *
                          (100 / 1000) *
                          alcoholPricePerLiter
                        ).toFixed(2)
                      }}
                      DA</b
                    ></span
                  >
                </li>
              </ul>
            </div>

            <!-- Warning state triggers if bulk storage is less than 2000 ml (2 Liters) -->
            <div
              class="inventory-status-display"
              :class="{ 'warning-border': alcoholStockMl < 300 }"
            >
              <p class="preview-title">{{ t('settings.fluidLevels', 'Current Fluid Levels:') }}</p>
              <div class="progress-bar-bg">
                <div
                  class="progress-bar-fill"
                  :style="{ width: Math.min(100, (alcoholStockMl / 1000) * 100) + '%' }"
                  :class="{ 'low-stock-bar': alcoholStockMl < 300 }"
                ></div>
              </div>
              <span class="stock-status-text">
                {{
                  t('settings.stockAvailable', '{amount} ml available in bulk storage', {
                    amount: alcoholStockMl.toFixed(0)
                  })
                }}
                <b v-if="alcoholStockMl < 300" class="critical-tag">{{
                  t('settings.lowStockWarning', 'Low Inventory Warning!')
                }}</b>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.catalog-container {
  --bg-dark: #0f0f11;
  --bg-card: #18181c;
  --bg-input: #222227;
  --border-subtle: #2d2d34;
  --text-primary: #f4f4f7;
  --text-muted: #8e8e9b;
  --color-accent: #34d399;
  --color-danger: #f43f5e;
  --color-interactive: #e4e4e7;
  font-family: system-ui, sans-serif;
  background-color: var(--bg-dark);
  color: var(--text-primary);
  min-height: 100vh;
  padding: 32px 24px;
  box-sizing: border-box;
}
.catalog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: 20px;
  margin-bottom: 28px;
}
.header-title {
  font-size: 1.6rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0;
}
.header-subtitle {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin: 4px 0 0 0;
}
.catalog-workspace {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.settings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 24px;
}
.settings-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
}
.card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 22px 0;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 20px;
}
.form-group label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-primary);
}
.input-prefix-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}
.form-control-input {
  width: 100%;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 10px 48px 10px 12px;
  font-size: 0.9rem;
  color: #ffffff;
  outline: none;
}
.form-control-input:focus {
  border-color: var(--color-accent);
}
.input-suffix {
  position: absolute;
  right: 14px;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-muted);
}
.explanation-card {
  background-color: #121215;
}
.formula-block {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.formula-preview-calculation {
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--text-primary);
}
.formula-preview-calculation ul {
  padding-left: 20px;
  margin: 8px 0 0 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.btn-action-save {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.btn-action-save:hover {
  background-color: var(--border-subtle);
  border-color: var(--color-accent);
}
.text-accent {
  color: var(--color-accent);
}
.toast-alert {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background-color: #14532d;
  border: 1px solid #166534;
  color: #bbf7d0;
  padding: 12px 20px;
  font-size: 0.8rem;
  font-weight: 600;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 2000;
}
.alert-icon {
  background-color: #16a34a;
  color: white;
  border-radius: 50%;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.65rem;
}

/* Style additions for ml stock parameters */
.stock-boundary {
  margin-top: 16px;
  border-top: 1px solid var(--border-subtle);
  padding-top: 20px;
}
.highlight-label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--color-accent) !important;
}
.stock-input {
  border-color: rgba(52, 211, 153, 0.2);
}
.stock-input:focus {
  border-color: var(--color-accent);
}
.field-help {
  font-size: 0.72rem;
  color: var(--text-muted);
  margin: 4px 0 0 0;
}
.inventory-status-display {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 12px;
}
.warning-border {
  border-color: var(--color-danger);
}
.preview-title {
  font-size: 0.8rem;
  font-weight: 600;
  margin: 0 0 8px 0;
}
.progress-bar-bg {
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
  height: 8px;
  overflow: hidden;
  margin-bottom: 8px;
}
.progress-bar-fill {
  background-color: var(--color-accent);
  height: 100%;
  transition: width 0.3s ease;
}
.low-stock-bar {
  background-color: var(--color-danger);
}
.stock-status-text {
  font-size: 0.75rem;
  display: flex;
  justify-content: space-between;
  color: var(--text-muted);
}
.critical-tag {
  color: var(--color-danger);
}
</style>
