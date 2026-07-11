<script setup>
import { ref, onMounted, onActivated , computed, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

// Data loaded from your database
const products = ref([])
const bottles = ref([])

// Search Input States
const oilSearchQuery = ref('')
const bottleSearchQuery = ref('')

// Filter Selection States (Mirrored exactly from management pages)
const activeOilStatus = ref('all') // 'all' | 'healthy' | 'low'
const activeOilStandard = ref('all') // 'all' | 'std1' | 'std2' | 'std3'
const activeBottleSizeFilter = ref('all') // 'all' | 'small' | 'medium' | 'large'
const activeBottlePriceFilter = ref('all') // 'all' | 'budget' | 'premium'

// Template element references for keyboard focus management
const oilSearchInput = ref(null)
const bottleSearchInput = ref(null)

// Current staging selections
const selectedProductId = ref(null)
const selectedBottleId = ref(null)
const quantity = ref(1)
const isFreeSale = ref(false) // 💳 Fidelity Claim Checkbox State

// Shopping basket (local list)
const cart = ref([])
const alertInfo = ref('')

// Asset binding
const standardOilImage = new URL('../assets/oilImage.jpg', import.meta.url).href

onActivated(async () => {
  const prodRes = await window.api.getProducts()
  if (prodRes?.success) products.value = prodRes.data

  const botRes = await window.api.getBottles()
  if (botRes?.success) {
    const rawBottles = botRes.data
    for (const bottle of rawBottles) {
      if (!bottle.imagePath) continue
      if (typeof bottle.imagePath === 'string' && bottle.imagePath.startsWith('data:image/')) continue

      const base64Result = await window.api.readImageBase64(bottle.imagePath)
      if (base64Result?.success) {
        bottle.imagePath = base64Result.data
      } else {
        bottle.imagePath = null
      }
    }
    bottles.value = rawBottles
  }

  window.addEventListener('keydown', handleGlobalShortcuts)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalShortcuts)
})

const handleGlobalShortcuts = (e) => {
  if (e.altKey && e.key.toLowerCase() === 'o') {
    e.preventDefault()
    oilSearchInput.value?.focus()
  } else if (e.altKey && e.key.toLowerCase() === 'g') {
    e.preventDefault()
    bottleSearchInput.value?.focus()
  } else if (e.ctrlKey && e.key === 'Enter') {
    e.preventDefault()
    if (cart.value.length > 0) checkout()
  }
}

const formatBottleImagePath = (rawPath) => {
  if (!rawPath) return ''
  if (rawPath.startsWith('data:image/')) return rawPath
  let cleanPath = rawPath.replace(/\\/g, '/')
  cleanPath = cleanPath.replace(/^file:\/\//i, '')
  return `file://${cleanPath}`
}

const handleImageError = (event) => {
  event.target.style.opacity = '0.2'
}

// Compute Oil filters based on OilPage rules (Independent Layers) - Capped at 10
const filteredOils = computed(() => {
  let result = products.value

  // 1. First layer filter: Stock Status (Independent)
  if (activeOilStatus.value === 'healthy') {
    result = result.filter(p => (p.stockMl || 0) >= 500)
  } else if (activeOilStatus.value === 'low') {
    result = result.filter(p => (p.stockMl || 0) < 500)
  }

  // 2. Second layer filter: Standard Grade Tier (Independent)
  if (activeOilStandard.value === 'std1') {
    result = result.filter(p => p.priceMultiplier === 1 || p.grade === 'standard-1')
  } else if (activeOilStandard.value === 'std2') {
    result = result.filter(p => p.priceMultiplier === 2 || p.grade === 'standard-2')
  } else if (activeOilStandard.value === 'std3') {
    result = result.filter(p => p.priceMultiplier === 3 || p.grade === 'standard-3')
  }

  // 3. Third layer: Text Search
  if (oilSearchQuery.value) {
    result = result.filter(p => 
      p.name.toLowerCase().includes(oilSearchQuery.value.toLowerCase())
    )
  }

  // 4. Final layer: Performance constraint slice (Show max 10 matched items)
  return result.slice(0, 10)
})

// Compute Glass filters based on GlassPage rules - Capped at 10
const filteredBottles = computed(() => {
  let result = bottles.value

  // 1. Capacity Rules
  if (activeBottleSizeFilter.value === 'small') {
    result = result.filter(b => b.capacityMl <= 30)
  } else if (activeBottleSizeFilter.value === 'medium') {
    result = result.filter(b => b.capacityMl > 30 && b.capacityMl <= 100)
  } else if (activeBottleSizeFilter.value === 'large') {
    result = result.filter(b => b.capacityMl > 100)
  }

  // 2. Price Tier Rules
  if (activeBottlePriceFilter.value === 'budget') {
    result = result.filter(b => parseFloat(b.baseRetailPrice || 0) <= 100)
  } else if (activeBottlePriceFilter.value === 'premium') {
    result = result.filter(b => parseFloat(b.baseRetailPrice || 0) > 100)
  }

  // 3. Third layer: Text Search
  if (bottleSearchQuery.value) {
    result = result.filter(b => b.name.toLowerCase().includes(bottleSearchQuery.value.toLowerCase()))
  }

  // 4. Final layer: Performance constraint slice (Show max 10 matched items)
  return result.slice(0, 10)
})

const activeSelectedOilName = computed(() => {
  const active = products.value.find(p => p.id === selectedProductId.value)
  return active ? active.name : null
})

const activeSelectedBottleName = computed(() => {
  const active = bottles.value.find(b => b.id === selectedBottleId.value)
  return active ? `${active.name} (${active.capacityMl}ml)` : null
})

const cartTotalValuation = computed(() => {
  return cart.value.reduce((sum, item) => sum + (item.price * item.quantitySold), 0)
})

const currentStagedVolumeOfProduct = (productId) => {
  return cart.value
    .filter(item => item.productId === productId)
    .reduce((total, item) => total + (item.size * item.quantitySold), 0)
}

const addItemToBasket = () => {
  if (!selectedProductId.value || !selectedBottleId.value) return

  const prod = products.value.find(p => p.id === selectedProductId.value)
  const bot = bottles.value.find(b => b.id === selectedBottleId.value)
  
  // Set unit price dynamically depending on whether it's a fidelity reward
  const unitPrice = isFreeSale.value ? 0 : parseFloat(bot.baseRetailPrice || 0)
  const incomingVolumeRequirement = bot.capacityMl * quantity.value
  const existingVolumeRequirement = currentStagedVolumeOfProduct(prod.id)
  const totalVolumeRequirement = incomingVolumeRequirement + existingVolumeRequirement
  const limit = prod.stockMl ?? 0

  if (totalVolumeRequirement > limit) {
    alert(t('pos.insufficientStock', { value: limit.toFixed(0) }))
    return
  }

  // Match items based on product, bottle size, AND whether it shares the same free status
  const matchingIndex = cart.value.findIndex(item => 
    item.productId === prod.id && 
    item.bottleId === bot.id && 
    item.isFree === isFreeSale.value
  )

  if (matchingIndex !== -1) {
    cart.value[matchingIndex].quantitySold += quantity.value
  } else {
    cart.value.push({
      productId: prod.id,
      bottleId: bot.id,
      quantitySold: quantity.value,
      name: prod.name,
      size: bot.capacityMl,
      price: unitPrice,
      isFree: isFreeSale.value // Sent downwards into pipeline processing arrays
    })
  }

  triggerToast(t('pos.addSuccess', { name: `${prod.name}${isFreeSale.value ? ' (Free Reward)' : ''}` }))
  selectedProductId.value = null
  selectedBottleId.value = null
  quantity.value = 1
  isFreeSale.value = false // Reset checkbox for the next item configuration
}

const adjustQuickQuantity = (amt) => {
  quantity.value = Math.max(1, quantity.value + amt)
}

const checkout = async () => {
  if (cart.value.length === 0) return

  const cleanPayload = cart.value.map(item => ({
    productId: item.productId,
    bottleId: item.bottleId,
    quantitySold: item.quantitySold,
    isFree: item.isFree || false // Injects true/false payload into database context tracking
  }))

  const response = await window.api.logSale(cleanPayload)

  if (response && response.success) {
    triggerToast(t('pos.saleSuccess'))
    cart.value = []
    const prodRes = await window.api.getProducts()
    if (prodRes?.success) products.value = prodRes.data
  } else {
    alert(t('pos.saleError', { message: response?.error || 'Could not connect to backend' }))
  }
}

const triggerToast = (msg) => {
  alertInfo.value = msg
  setTimeout(() => { alertInfo.value = '' }, 3000)
}
</script>

<template>
  <div class="pos-container">
    <header class="pos-header">
      <div>
        <h1 class="header-title">{{ t('pos.title') }}</h1>
        <p class="header-subtitle">{{ t('pos.subtitle') }}</p>
      </div>
      <div class="shortcut-legend-bar">
        <span class="legend-pill"><kbd>Alt + O</kbd> {{ t('pos.focusOils') }}</span>
        <span class="legend-pill"><kbd>Alt + G</kbd> {{ t('pos.focusGlass') }}</span>
        <span class="legend-pill"><kbd>Ctrl + Enter</kbd> {{ t('pos.finalizeSale') }}</span>
      </div>
    </header>

    <transition name="fade">
      <div v-if="alertInfo" class="toast-alert">
        <span class="alert-icon">✓</span> {{ alertInfo }}
      </div>
    </transition>

    <div class="pos-workspace-grid">
      <section class="selection-matrix-stage viewport-scroll-lock">
        
        <div class="form-card matrix-group-wrapper flex-fill-card">
          <div class="matrix-subheader-extended">
            <div class="subheader-heading-group">
              <h3 class="card-title">{{ t('pos.selectOil') }}</h3>
              <span v-if="activeSelectedOilName" class="context-pill oil-pill">✓ {{ activeSelectedOilName }}</span>
            </div>
            
            <div class="filter-pills-row wrap-pills">
              <button type="button" :class="['filter-tab-btn', activeOilStatus === 'all' ? 'tab-active' : '']" @click="activeOilStatus = 'all'">{{ t('pos.all') }}</button>
              <button type="button" :class="['filter-tab-btn', activeOilStatus === 'healthy' ? 'tab-active' : '']" @click="activeOilStatus = 'healthy'">{{ t('pos.healthy') }}</button>
              <button type="button" :class="['filter-tab-btn', activeOilStatus === 'low' ? 'tab-active' : '']" @click="activeOilStatus = 'low'">{{ t('pos.lowStock') }}</button>
              <div class="pill-divider"></div>
              <button type="button" :class="['filter-tab-btn', activeOilStandard === 'std1' ? 'tab-active' : '']" @click="activeOilStandard = 'std1'">{{ t('pos.std1') }}</button>
              <button type="button" :class="['filter-tab-btn', activeOilStandard === 'std2' ? 'tab-active' : '']" @click="activeOilStandard = 'std2'">{{ t('pos.std2') }}</button>
              <button type="button" :class="['filter-tab-btn', activeOilStandard === 'std3' ? 'tab-active' : '']" @click="activeOilStandard = 'std3'">{{ t('pos.std3') }}</button>
            </div>

            <input type="text" ref="oilSearchInput" v-model="oilSearchQuery" class="form-control matrix-search-bar" :placeholder="t('pos.searchOils')" />
          </div>
          
          <div class="component-squares-grid scrollable-sub-viewport">
            <div 
              v-for="p in filteredOils" 
              :key="p.id" 
              :class="['square-card', selectedProductId === p.id ? 'selected' : '', (p.stockMl || 0) < 30 ? 'border-warning' : 'border-healthy']"
              @click="selectedProductId = p.id"
            >
              <div class="square-card-inner">
                <div class="square-image-wrapper">
                  <img :src="standardOilImage" @error="handleImageError" alt="Oil Base Asset" />
                  <span v-if="selectedProductId === p.id" class="selection-indicator-dot">✓</span>
                </div>
                <div class="square-details">
                  <p class="square-title">{{ p.name }}</p>
                  <div class="square-split-meta">
                    <span class="square-meta" :class="{ 'low-stock-alert': (p.stockMl || 0) < 30 }">
                      {{ t('pos.oilLeft', { value: p.stockMl ? p.stockMl.toFixed(0) : '0' }) }}
                    </span>
                    <span class="square-grade-badge">
                      {{ p.grade ? p.grade.replace('standard-', 'ST-') : `Cat ${p.standardCategory || 1}` }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="form-card matrix-group-wrapper flex-fill-card">
          <div class="matrix-subheader-extended">
            <div class="subheader-heading-group">
              <h3 class="card-title">{{ t('pos.selectGlass') }}</h3>
              <span v-if="activeSelectedBottleName" class="context-pill bottle-pill">✓ {{ activeSelectedBottleName }}</span>
            </div>

            <div class="dual-filter-wrapper">
              <div class="filter-pills-row">
                <button type="button" :class="['filter-tab-btn', activeBottleSizeFilter === 'all' ? 'tab-active' : '']" @click="activeBottleSizeFilter = 'all'">{{ t('pos.allSizes') }}</button>
                <button type="button" :class="['filter-tab-btn', activeBottleSizeFilter === 'small' ? 'tab-active' : '']" @click="activeBottleSizeFilter = 'small'">{{ t('pos.small') }}</button>
                <button type="button" :class="['filter-tab-btn', activeBottleSizeFilter === 'medium' ? 'tab-active' : '']" @click="activeBottleSizeFilter = 'medium'">{{ t('pos.medium') }}</button>
                <button type="button" :class="['filter-tab-btn', activeBottleSizeFilter === 'large' ? 'tab-active' : '']" @click="activeBottleSizeFilter = 'large'">{{ t('pos.large') }}</button>
              </div>
              <div class="filter-pills-row">
                <button type="button" :class="['filter-tab-btn', activeBottlePriceFilter === 'all' ? 'tab-active' : '']" @click="activeBottlePriceFilter = 'all'">{{ t('pos.allPrices') }}</button>
                <button type="button" :class="['filter-tab-btn', activeBottlePriceFilter === 'budget' ? 'tab-active' : '']" @click="activeBottlePriceFilter = 'budget'">{{ t('pos.budget') }}</button>
                <button type="button" :class="['filter-tab-btn', activeBottlePriceFilter === 'premium' ? 'tab-active' : '']" @click="activeBottlePriceFilter = 'premium'">{{ t('pos.premium') }}</button>
              </div>
            </div>

            <input type="text" ref="bottleSearchInput" v-model="bottleSearchQuery" class="form-control matrix-search-bar" :placeholder="t('pos.searchGlass')" />
          </div>

          <div class="component-squares-grid scrollable-sub-viewport">
            <div 
              v-for="b in filteredBottles" 
              :key="b.id" 
              :class="['square-card', selectedBottleId === b.id ? 'selected' : '']"
              @click="selectedBottleId = b.id"
            >
              <div class="square-card-inner">
                <div class="square-image-wrapper glass-bg">
                  <img v-if="b.imagePath" :src="formatBottleImagePath(b.imagePath)" @error="handleImageError" alt="Vessel Asset" />
                  <span v-else class="vessel-placeholder-icon">🍾</span>
                  <span v-if="selectedBottleId === b.id" class="selection-indicator-dot">✓</span>
                </div>
                <div class="square-details">
                  <p class="square-title">{{ b.name }}</p>
                  <div class="square-split-meta">
                    <span class="square-meta font-mono-label">{{ b.capacityMl ?? 0 }}ml</span>
                    <span class="square-price-badge">
                      {{ b.baseRetailPrice ? parseFloat(b.baseRetailPrice).toFixed(0) : '0' }} DA
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="form-card distribution-action-strip">
          <div class="quantity-inline-input">
            <label for="quantity">{{ t('pos.batchMultiplier') }}</label>
            <div class="quantity-input-group">
              <button type="button" @click="adjustQuickQuantity(-1)" class="math-adjust-btn" :disabled="quantity <= 1">">−</button>
              <input id="quantity" type="number" v-model.number="quantity" min="1" class="form-control action-count-field" />
              <button type="button" @click="adjustQuickQuantity(1)" class="math-adjust-btn">＋</button>
            </div>

            <div class="fidelity-toggle-box">
              <input type="checkbox" id="fidelity-free" v-model="isFreeSale" class="fidelity-checkbox" />
              <label for="fidelity-free" class="fidelity-label">{{ t('pos.fidelityFree') }}</label>
            </div>
          </div>
          <button @click="addItemToBasket" class="btn btn-primary stage-form-btn" :disabled="!selectedProductId || !selectedBottleId">
            {{ t('pos.stageConfig') }}
          </button>
        </div>
      </section>

      <section class="table-card fluid-basket-layout viewport-scroll-lock">
        <div class="basket-headline-wrapper">
          <h3 class="card-title">{{ t('pos.basketTitle') }}</h3>
          <span class="multiplier-badge" v-if="cart.length">{{ t('pos.linesActive', { count: cart.length }) }}</span>
        </div>
        
        <div class="table-scroll-wrapper basket-table-growth scrollable-sub-viewport">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ t('pos.formula') }}</th>
                <th>{{ t('pos.cap') }}</th>
                <th class="text-right">{{ t('pos.unitPrice') }}</th>
                <th class="text-right">{{ t('pos.qty') }}</th>
                <th class="text-right">{{ t('pos.total') }}</th>
                <th class="text-center">{{ t('pos.void') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="cart.length === 0">
                <td colspan="6" class="empty-table-state">{{ t('pos.emptyBasket') }}</td>
              </tr>
              <tr v-for="(item, index) in cart" :key="index" class="table-row-interactive">
                <td class="font-bold text-highlight">
                  💧 {{ item.name }}
                  <span v-if="item.isFree" class="free-badge-indicator">FREE</span>
                </td>
                <td class="font-mono-label text-muted">{{ item.size }} ml</td>
                <td class="font-mono-label text-muted text-right">
                  {{ item.isFree ? '0' : item.price }}
                </td>
                <td class="font-mono-label font-bold text-right text-accent">×{{ item.quantitySold }}</td>
                <td class="font-mono-label text-right text-highlight font-bold">
                  {{ item.isFree ? '0' : (item.price * item.quantitySold).toLocaleString() }}
                </td>
                <td class="text-center">
                  <button @click="cart.splice(index, 1)" class="row-strip-delete-btn">✕</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="summary-valuation-banner" :class="{ 'has-items': cart.length > 0 }">
          <span class="valuation-title">{{ t('pos.aggregate') }}</span>
          <span class="valuation-price">{{ cartTotalValuation.toLocaleString() }} DA</span>
        </div>

        <div class="checkout-action-footer">
          <button @click="checkout" class="btn btn-primary commit-checkout-btn" :disabled="cart.length === 0">
            {{ t('pos.checkout') }}
          </button>
        </div>
      </section>

    </div>
  </div>
</template>

<style scoped>
/* Core Theming Context Stylesheets */
.pos-container {
  --bg-dark: #0a0a0c;
  --bg-card: #131316;
  --bg-input: #1c1c21;
  --border-subtle: #26262b;
  --text-primary: #f4f4f7;
  --text-muted: #71717a;
  --color-accent: #10b981;
  --color-danger: #ef4444;
  --color-interactive: #ffffff;
  
  font-family: system-ui, sans-serif;
  background-color: var(--bg-dark);
  color: var(--text-primary);
  height: 100vh;
  padding: 16px 20px;
  box-sizing: border-box;
  overflow: hidden; 
}
.pos-header { border-bottom: 1px solid var(--border-subtle); padding-bottom: 10px; margin-bottom: 14px; height: 48px; display: flex; justify-content: space-between; align-items: flex-end; }
.shortcut-legend-bar { display: flex; gap: 8px; }
.legend-pill { font-size: 0.65rem; color: var(--text-muted); background-color: var(--bg-card); border: 1px solid var(--border-subtle); padding: 3px 6px; border-radius: 4px; }
.legend-pill kbd { background-color: var(--bg-input); padding: 1px 3px; border-radius: 2px; color: #ffffff; font-family: monospace; }
.header-title { font-size: 1.25rem; font-weight: 700; margin: 0; }
.header-subtitle { font-size: 0.75rem; color: var(--text-muted); margin: 1px 0 0 0; }

.pos-workspace-grid { display: grid; grid-template-columns: 5.8fr 4.2fr; gap: 16px; height: calc(100vh - 84px); }
.viewport-scroll-lock { max-height: 100%; display: flex; flex-direction: column; overflow: hidden; }
.scrollable-sub-viewport { flex-grow: 1; overflow-y: auto; padding-right: 4px; }
.selection-matrix-stage { gap: 14px; }
.form-card, .table-card { background-color: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 10px; padding: 14px; box-sizing: border-box; }
.flex-fill-card { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.matrix-group-wrapper { display: flex; flex-direction: column; }
.matrix-subheader-extended { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 12px; flex-shrink: 0; }
.subheader-heading-group { display: flex; align-items: center; gap: 8px; }

.dual-filter-wrapper { display: flex; flex-direction: column; gap: 4px; }
.filter-pills-row { display: flex; background-color: var(--bg-input); padding: 3px; border-radius: 6px; border: 1px solid var(--border-subtle); gap: 2px; align-items: center; }
.wrap-pills { flex-wrap: wrap; max-width: 420px; }
.pill-divider { width: 1px; height: 14px; background-color: var(--border-subtle); margin: 0 4px; }
.filter-tab-btn { background: transparent; border: none; color: var(--text-muted); font-size: 0.65rem; font-weight: 600; padding: 4px 10px; border-radius: 4px; cursor: pointer; }
.filter-tab-btn:hover { color: #ffffff; }
.tab-active { background-color: #27272a; color: #ffffff !important; }

.context-pill { font-size: 0.65rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; }
.oil-pill { background-color: rgba(16, 185, 129, 0.12); color: #34d399; }
.bottle-pill { background-color: rgba(59, 130, 246, 0.12); color: #60a5fa; }
.matrix-search-bar { max-width: 140px; padding: 4px 8px; font-size: 0.75rem; }
.card-title { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin: 0; }

.component-squares-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(115px, 1fr)); gap: 8px; }
.square-card { position: relative; width: 100%; aspect-ratio: 1 / 1; background-color: var(--bg-input); border: 1px solid var(--border-subtle); border-radius: 6px; overflow: hidden; cursor: pointer; box-sizing: border-box; }
.square-card.selected { border-color: var(--color-accent) !important; background-color: #11221a; }
.border-healthy { border-left: 3px solid #14532d; }
.border-warning { border-left: 3px solid #78350f; }
.square-card-inner {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden; 
}
.square-image-wrapper {
  position: relative;
  width: 100%;
  flex: 1 1 0%; 
  min-height: 0; 
  background-color: #0d0d0f;
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 1px solid var(--border-subtle);
}
.square-image-wrapper img { width: 100%; height: 100%; object-fit: cover; }
.selection-indicator-dot { position: absolute; top: 4px; right: 4px; background: var(--color-accent); color: #fff; width: 14px; height: 14px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.6rem; }
.glass-bg { background-color: #141417; }
.vessel-placeholder-icon { font-size: 1.25rem; }
.square-details {
  padding: 6px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  flex: 0 0 42px; 
  background: #17171c;
  box-sizing: border-box;
}
.square-title { margin: 0; font-size: 0.7rem; font-weight: 600; color: #ffffff; line-height: 1.15; }
.square-split-meta { display: flex; justify-content: space-between; align-items: center; }
.square-meta { font-size: 0.6rem; color: var(--text-muted); }
.font-mono-label { font-family: monospace; }
.low-stock-alert { color: #f59e0b; font-weight: 600; }
.square-price-badge { font-size: 0.65rem; font-weight: 700; color: #34d399; font-family: monospace; }

.distribution-action-strip { display: flex; justify-content: space-between; align-items: center; padding: 8px 14px; flex-shrink: 0; }
.quantity-inline-input { display: flex; align-items: center; gap: 16px; }
.quantity-inline-input label { font-size: 0.65rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
.quantity-input-group { display: flex; gap: 3px; align-items: center; }
.action-count-field { width: 48px; text-align: center; padding: 4px !important; font-size: 0.75rem !important; }
.math-adjust-btn { background: var(--bg-input); border: 1px solid var(--border-subtle); color: #ffffff; width: 24px; height: 24px; border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.stage-form-btn { max-width: 200px; padding: 8px !important; font-size: 0.75rem !important; }

/* 💳 Fidelity Controls UI */
.fidelity-toggle-box { display: flex; align-items: center; gap: 6px; margin-left: 8px; border-left: 1px solid var(--border-subtle); padding-left: 14px; }
.fidelity-checkbox { width: 14px; height: 14px; cursor: pointer; accent-color: #fbbf24; }
.fidelity-label { font-size: 0.7rem; font-weight: 700; color: #fbbf24 !important; cursor: pointer; text-transform: uppercase; letter-spacing: 0.02em; }
.free-badge-indicator { font-size: 0.55rem; background-color: rgba(251, 191, 36, 0.15); color: #fbbf24; padding: 1px 4px; border-radius: 3px; margin-left: 6px; font-weight: 800; border: 1px solid rgba(251, 191, 36, 0.3); vertical-align: middle; }

.fluid-basket-layout { height: 100%; }
.basket-headline-wrapper { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.form-control { background-color: var(--bg-input); border: 1px solid var(--border-subtle); border-radius: 4px; padding: 6px 8px; font-size: 0.75rem; color: #ffffff; }
.btn { width: 100%; padding: 10px; border-radius: 5px; font-size: 0.75rem; font-weight: 600; border: none; cursor: pointer; }
.btn-primary { background-color: var(--color-interactive); color: #0a0a0c; }
.basket-table-growth { border: 1px solid var(--border-subtle); border-radius: 6px; background-color: #0e0e11; padding: 0 8px; }
.data-table { width: 100%; border-collapse: collapse; font-size: 0.75rem; }
.data-table th { color: var(--text-muted); font-size: 0.6rem; text-transform: uppercase; padding: 10px 4px; border-bottom: 1px solid var(--border-subtle); }
.table-row-interactive { border-bottom: 1px solid #18181c; }
.table-row-interactive td { padding: 10px 4px; }
.text-right { text-align: right; }
.text-center { text-align: center; }
.row-strip-delete-btn { background: transparent; color: var(--text-muted); border: none; cursor: pointer; }
.text-highlight { color: #ffffff; }
.text-accent { color: #34d399; }
.multiplier-badge { font-family: monospace; background-color: #1c1c21; color: #fbbf24; padding: 2px 5px; border-radius: 4px; font-size: 0.65rem; }
.empty-table-state { text-align: center; color: var(--text-muted); padding: 50px 0 !important; font-style: italic; }

.summary-valuation-banner { display: flex; justify-content: space-between; align-items: center; background-color: var(--bg-input); border: 1px solid var(--border-subtle); border-radius: 4px; padding: 10px; margin-top: 8px; }
.valuation-title { font-size: 0.6rem; color: var(--text-muted); }
.valuation-price { font-family: monospace; font-size: 1rem; font-weight: 800; color: #34d399; }
.checkout-action-footer { margin-top: 10px; }
.commit-checkout-btn { background-color: #10b981 !important; color: white !important; }
.commit-checkout-btn:disabled { opacity: 0.3; cursor: not-allowed; }

.toast-alert { position: fixed; bottom: 16px; right: 16px; background-color: #14532d; color: #bbf7d0; padding: 8px 14px; font-size: 0.7rem; border-radius: 5px; z-index: 100; display: flex; gap: 6px; }
.alert-icon { background-color: #16a34a; border-radius: 50%; width: 12px; height: 12px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.55rem; color: white; }

/* Custom Mini Scroll Setup */
.scrollable-sub-viewport::-webkit-scrollbar { width: 4px; }
.scrollable-sub-viewport::-webkit-scrollbar-track { background: transparent; }
.scrollable-sub-viewport::-webkit-scrollbar-thumb { background: var(--border-subtle); border-radius: 4px; }
</style>