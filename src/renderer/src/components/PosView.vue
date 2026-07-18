<script setup>
import { ref, onMounted, onActivated, computed, onBeforeUnmount, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

// Data loaded from your database
const products = ref([])
const bottles = ref([])
const categories = ref([])

// Search Input States
const oilSearchQuery = ref('')
const bottleSearchQuery = ref('')

// Filter Selection States
const activeOilStatus = ref('all') // 'all' | 'healthy' | 'low'
const activeOilStandard = ref('all') // 'all' | 'std1' | 'std2' | 'std3'
const activeOilCategory = ref('all') // 'all' | categoryId

// Searchable Category Dropdown local states
const showCategoryDropdown = ref(false)
const categorySearchQuery = ref('')
const categoryDropdownRef = ref(null)
const categorySearchInputRef = ref(null)

const activeBottleSizeFilter = ref('all') // 'all' | 'small' | 'medium' | 'large'
const activeBottlePriceFilter = ref('all') // 'all' | 'budget' | 'premium'

// Template element references for keyboard focus management
const oilSearchInput = ref(null)
const bottleSearchInput = ref(null)

// Current staging selections
const selectedProductId = ref(null)
const selectedBottleId = ref(null)
const quantity = ref(1)
const isFreeSale = ref(false) // Fidelity Claim Checkbox State

// --- NEW STATE FOR CUSTOM 'WITHOUT GLASS' POURS ---
const withoutGlass = ref(false)
const customCapacityMl = ref(30)
const customPrice = ref(1500)

// Shopping basket (local list)
const cart = ref([])
const alertInfo = ref('')

// Asset binding
const standardOilImage = new URL('../assets/oilImage.jpg', import.meta.url).href
const showDetailsModal = ref(false)
const activeDetailsType = ref(null) // 'product' or 'bottle'
const detailsItem = ref(null)

const openDetails = (item, type, event) => {
  event.stopPropagation() // Prevent selecting the card when clicking the info button
  detailsItem.value = item
  activeDetailsType.value = type
  showDetailsModal.value = true
}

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

  const catRes = await window.api.getCategories()
  if (catRes?.success) categories.value = catRes.data

  window.addEventListener('keydown', handleGlobalShortcuts)
  document.addEventListener('click', handleOutsideClick)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalShortcuts)
  document.removeEventListener('click', handleOutsideClick)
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

// Custom searchable category dropdown mechanics
const filteredCategoriesList = computed(() => {
  if (!categorySearchQuery.value) return categories.value
  return categories.value.filter(cat => 
    cat.name.toLowerCase().includes(categorySearchQuery.value.toLowerCase())
  )
})

const selectedCategoryLabel = computed(() => {
  if (activeOilCategory.value === 'all') {
    return t('pos.allCats')
  }
  const matched = categories.value.find(cat => String(cat.id) === activeOilCategory.value)
  return matched ? matched.name : t('pos.allCats')
})

const toggleCategoryDropdown = () => {
  showCategoryDropdown.value = !showCategoryDropdown.value
  if (showCategoryDropdown.value) {
    categorySearchQuery.value = ''
    nextTick(() => {
      categorySearchInputRef.value?.focus()
    })
  }
}

const selectCategoryOption = (val) => {
  activeOilCategory.value = val
  showCategoryDropdown.value = false
}

const handleOutsideClick = (e) => {
  if (categoryDropdownRef.value && !categoryDropdownRef.value.contains(e.target)) {
    showCategoryDropdown.value = false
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

// Compute Oil filters
const filteredOils = computed(() => {
  let result = products.value

  if (activeOilStatus.value === 'healthy') {
    result = result.filter(p => (p.stockMl || 0) >= 500)
  } else if (activeOilStatus.value === 'low') {
    result = result.filter(p => (p.stockMl || 0) < 500)
  }

  if (activeOilStandard.value === 'std1') {
    result = result.filter(p => p.priceMultiplier === 1 || p.grade === 'standard-1')
  } else if (activeOilStandard.value === 'std2') {
    result = result.filter(p => p.priceMultiplier === 2 || p.grade === 'standard-2')
  } else if (activeOilStandard.value === 'std3') {
    result = result.filter(p => p.priceMultiplier === 3 || p.grade === 'standard-3')
  }

  if (activeOilCategory.value !== 'all') {
    const targetCatId = parseInt(activeOilCategory.value)
    result = result.filter(p => 
      p.categories && p.categories.some(cat => cat.id === targetCatId)
    )
  }

  if (oilSearchQuery.value) {
    result = result.filter(p => 
      p.name.toLowerCase().includes(oilSearchQuery.value.toLowerCase())
    )
  }

  return result.slice(0, 10)
})

// Compute Glass filters
const filteredBottles = computed(() => {
  let result = bottles.value

  if (activeBottleSizeFilter.value === 'small') {
    result = result.filter(b => b.capacityMl <= 30)
  } else if (activeBottleSizeFilter.value === 'medium') {
    result = result.filter(b => b.capacityMl > 30 && b.capacityMl <= 100)
  } else if (activeBottleSizeFilter.value === 'large') {
    result = result.filter(b => b.capacityMl > 100)
  }

  if (activeBottlePriceFilter.value === 'budget') {
    result = result.filter(b => parseFloat(b.baseRetailPrice || 0) <= 100)
  } else if (activeBottlePriceFilter.value === 'premium') {
    result = result.filter(b => parseFloat(b.baseRetailPrice || 0) > 100)
  }

  if (bottleSearchQuery.value) {
    result = result.filter(b => b.name.toLowerCase().includes(bottleSearchQuery.value.toLowerCase()))
  }

  return result.slice(0, 10)
})

const activeSelectedOilName = computed(() => {
  const active = products.value.find(p => p.id === selectedProductId.value)
  return active ? active.name : null
})

const activeSelectedBottleName = computed(() => {
  if (withoutGlass.value) {
    return `Custom (${customCapacityMl.value}ml / No Glass)`
  }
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
  if (!selectedProductId.value) return
  if (!withoutGlass.value && !selectedBottleId.value) return

  const prod = products.value.find(p => p.id === selectedProductId.value)
  let unitPrice = 0
  let incomingVolumeRequirement = 0
  let bot = null

  if (withoutGlass.value) {
    unitPrice = isFreeSale.value ? 0 : parseFloat(customPrice.value || 0)
    incomingVolumeRequirement = parseFloat(customCapacityMl.value) * quantity.value
  } else {
    bot = bottles.value.find(b => b.id === selectedBottleId.value)
    unitPrice = isFreeSale.value ? 0 : parseFloat(bot.baseRetailPrice || 0)
    incomingVolumeRequirement = bot.capacityMl * quantity.value
  }

  const existingVolumeRequirement = currentStagedVolumeOfProduct(prod.id)
  const totalVolumeRequirement = incomingVolumeRequirement + existingVolumeRequirement
  const limit = prod.stockMl ?? 0

  if (totalVolumeRequirement > limit) {
    alert(t('pos.insufficientStock', { value: limit.toFixed(0) }))
    return
  }

  // Matching key checks (treating standard and "withoutGlass" as separate line configurations)
  const matchingIndex = cart.value.findIndex(item => 
    item.productId === prod.id && 
    item.bottleId === (withoutGlass.value ? null : bot.id) && 
    item.withoutGlass === withoutGlass.value &&
    item.isFree === isFreeSale.value
  )

  if (matchingIndex !== -1) {
    cart.value[matchingIndex].quantitySold += quantity.value
  } else {
    cart.value.push({
      productId: prod.id,
      bottleId: withoutGlass.value ? null : bot.id,
      quantitySold: quantity.value,
      name: prod.name,
      size: withoutGlass.value ? parseFloat(customCapacityMl.value) : bot.capacityMl,
      price: unitPrice,
      isFree: isFreeSale.value,
      withoutGlass: withoutGlass.value,
      // Pass parameters safely to match Backend logs
      customCapacityMl: withoutGlass.value ? parseFloat(customCapacityMl.value) : null,
      customPrice: withoutGlass.value ? parseFloat(customPrice.value) : null
    })
  }

  triggerToast(t('pos.addSuccess', { name: `${prod.name}${isFreeSale.value ? ' (Free Reward)' : ''}` }))
  
  // Reset Config form cleanly
  selectedProductId.value = null
  selectedBottleId.value = null
  quantity.value = 1
  isFreeSale.value = false
  withoutGlass.value = false
}

const adjustQuickQuantity = (amt) => {
  quantity.value = Math.max(1, quantity.value + amt)
}

const checkout = async () => {
  if (cart.value.length === 0) return

  // 1. Format payload to match the backend expectations
  const cleanPayload = cart.value.map(item => ({
    productId: item.productId,
    bottleId: item.bottleId, // nullable
    quantitySold: item.quantitySold,
    isFree: item.isFree || false,
    withoutGlass: item.withoutGlass || false,
    customCapacityMl: item.customCapacityMl,
    customPrice: item.customPrice
  }))

  // 2. Fetch current configurations directly from localStorage
  const currentStockMl = parseFloat(localStorage.getItem('setting_alcohol_stock')) || 10000.0
  const settingsPayload = {
    alcoholPricePerLiter: parseFloat(localStorage.getItem('setting_alcohol_price')) || 1200.0,
    defaultOilPercentage: parseFloat(localStorage.getItem('setting_oil_percentage')) || 20.0,
    alcoholStockMl: currentStockMl
  }

  // 3. Log sale with wrapped cartItems and dynamic settings parameters
  const response = await window.api.logSale({
    cartItems: cleanPayload,
    settings: settingsPayload
  })

  if (response && response.success) {
    triggerToast(t('pos.saleSuccess'))
    cart.value = []

    // 🟢 Deduct precisely consumed bulk alcohol from localStorage
    const alcoholUsed = response.data?.totalAlcoholUsedMl || 0
    if (alcoholUsed > 0) {
      const newStock = Math.max(0, currentStockMl - alcoholUsed)
      localStorage.setItem('setting_alcohol_stock', newStock.toFixed(1))
    }
    
    // Refresh product stock amounts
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
        <h1 class="pos-main-title">{{ t('pos.title') }}</h1>
        <p class="pos-subtitle">{{ t('pos.subtitle') }}</p>
      </div>
      <div class="shortcut-legend">
        <span class="legend-badge"><kbd>Alt + O</kbd> {{ t('pos.focusOils') }}</span>
        <span class="legend-badge"><kbd>Alt + G</kbd> {{ t('pos.focusGlass') }}</span>
        <span class="legend-badge"><kbd>Ctrl + Enter</kbd> {{ t('pos.finalizeSale') }}</span>
      </div>
    </header>

    <transition name="fade">
      <div v-if="alertInfo" class="toast-notification">
        <span class="toast-check">✓</span> {{ alertInfo }}
      </div>
    </transition>

    <div class="pos-layout-grid">
      <section class="left-selection-column">
        
        <!-- COLUMN SECTION 1: OIL SELECTION -->
        <div class="control-card flex-grow-section">
          <div class="card-header-actions">
            <div class="title-with-badge">
              <h3 class="card-section-label">{{ t('pos.selectOil') }}</h3>
              <span v-if="activeSelectedOilName" class="selected-green-pill">✓ {{ activeSelectedOilName }}</span>
            </div>
            
            <div class="filter-strip">
              <button type="button" :class="['filter-btn', { active: activeOilStatus === 'all' }]" @click="activeOilStatus = 'all'">{{ t('pos.all') }}</button>
              <button type="button" :class="['filter-btn', { active: activeOilStatus === 'healthy' }]" @click="activeOilStatus = 'healthy'">{{ t('pos.healthy') }}</button>
              <button type="button" :class="['filter-btn', { active: activeOilStatus === 'low' }]" @click="activeOilStatus = 'low'">{{ t('pos.lowStock') }}</button>
              <div class="vertical-divider"></div>
              <button type="button" :class="['filter-btn', { active: activeOilStandard === 'std1' }]" @click="activeOilStandard = 'std1'">{{ t('pos.std1') }}</button>
              <button type="button" :class="['filter-btn', { active: activeOilStandard === 'std2' }]" @click="activeOilStandard = 'std2'">{{ t('pos.std2') }}</button>
              <button type="button" :class="['filter-btn', { active: activeOilStandard === 'std3' }]" @click="activeOilStandard = 'std3'">{{ t('pos.std3') }}</button>
              <div class="vertical-divider"></div>

              <div class="relative-dropdown" ref="categoryDropdownRef">
                <div class="custom-dropdown-select" @click="toggleCategoryDropdown">
                  <span>{{ selectedCategoryLabel }}</span>
                  <span class="dropdown-caret" :class="{ rotated: showCategoryDropdown }">▼</span>
                </div>
                
                <transition name="dropdown-fade">
                  <div v-if="showCategoryDropdown" class="dropdown-menu">
                    <div class="dropdown-search-box">
                      <span class="search-icon">🔍</span>
                      <input
                        ref="categorySearchInputRef"
                        v-model="categorySearchQuery"
                        type="text"
                        placeholder="Search categories..."
                        class="dropdown-search-input"
                        @click.stopPropagation
                      />
                    </div>
                    <ul class="dropdown-list-items">
                      <li 
                        class="dropdown-option"
                        :class="{ 'active-option': activeOilCategory === 'all' }"
                        @click="selectCategoryOption('all')"
                      >
                        {{ t('pos.allCats') }}
                      </li>
                      <li 
                        v-for="cat in filteredCategoriesList" 
                        :key="cat.id" 
                        class="dropdown-option"
                        :class="{ 'active-option': activeOilCategory === String(cat.id) }"
                        :style="{ color: activeOilCategory === String(cat.id) ? '#ffffff' : cat.color }"
                        @click="selectCategoryOption(String(cat.id))"
                      >
                        {{ cat.name }}
                      </li>
                      <li v-if="filteredCategoriesList.length === 0" class="dropdown-no-results">
                        No matching categories
                      </li>
                    </ul>
                  </div>
                </transition>
              </div>

            </div>

            <input type="text" ref="oilSearchInput" v-model="oilSearchQuery" class="search-field" :placeholder="t('pos.searchOils')" />
          </div>
          
         <div class="scrollable-grid-area">
  <div class="items-square-grid">
    <template v-for="p in filteredOils" :key="p.id">
      <div 
        v-if="(p.stockMl || 0) > 0"
        class="compact-item-card oil-card-compact"
        :class="[
          selectedProductId === p.id ? 'active-outline-emerald' : '', 
          (p.stockMl || 0) < 30 ? 'low-stock-border' : ''
        ]"
        @click="selectedProductId = p.id"
      >
        <div class="square-card-inner">
          <div class="compact-img">
            <img :src="standardOilImage" @error="handleImageError" alt="Oil Asset" />
            <span v-if="selectedProductId === p.id" class="check-indicator">✓</span>
          </div>
          <div class="card-text-details">
            <p class="square-title">{{ p.name }}</p>
            
            <div v-if="p.categories && p.categories.length" class="badges-row">
              <span 
                v-for="cat in p.categories.slice(0, 2)" 
                :key="cat.id"
                class="mini-category-badge"
                :style="{ color: cat.color, borderColor: cat.color, backgroundColor: cat.color + '15' }"
              >
                {{ cat.name }}
              </span>
            </div>

            <div class="square-split-meta">
              <span class="left-meta" :class="{ 'warning-text': (p.stockMl || 0) < 30 }">
                {{ p.stockMl ? p.stockMl.toFixed(0) : '0' }} ml left
              </span>
              <span class="right-meta-badge">
                {{ p.grade ? p.grade.replace('standard-', 'ST-') : `Cat ${p.standardCategory || 1}` }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</div>
        </div>

        <!-- SALE MODE SELECTOR: STANDARD BOTTLE VS CUSTOM POUR -->
        <div class="control-card py-3 px-4 flex flex-row items-center gap-4 border-b border-gray-100">
          <span class="text-xs font-black uppercase text-gray-400 tracking-wider">{{ t('pos.saleType') }}</span>
          <div class="filter-strip flex gap-2">
            <button 
              type="button" 
              class="filter-btn" 
              :class="{ active: !withoutGlass }" 
              @click="withoutGlass = false"
            >
              🏢 {{ t('pos.standardGlass', 'With Bottle') }}
            </button>
            <button 
              type="button" 
              class="filter-btn" 
              :class="{ active: withoutGlass }" 
              @click="withoutGlass = true"
            >
              🧪 {{ t('pos.withoutGlass', 'Without Glass') }}
            </button>
          </div>
        </div>

        <!-- COLUMN SECTION 2: GLASS CONFIGURATION OR CUSTOM INPUT FIELDS -->
        <div class="control-card flex-grow-section">
          
          <!-- CUSTOM CONFIGURATION (WITHOUT GLASS OPTION ACTIVATED) -->
        <div v-if="withoutGlass" class="without-glass-config-panel override-accent">
  <div class="card-header-actions" style="margin-bottom: 0;">
    <h3 class="card-section-label">Configure Manual Pour Formula</h3>
    <p class="config-helper-desc">
      Pouring concentrate straight to a client container without deducting glass inventory stock.
    </p>
  </div>
  
  <div class="config-inputs-row">
    <div class="config-input-group">
      <label class="config-input-label">Pure Oil Pour Volume (ml)</label>
      <input 
        type="number" 
        v-model.number="customCapacityMl" 
        min="1" 
        class="search-field" 
        placeholder="e.g., 30" 
      />
    </div>
    
    <div class="config-input-group">
      <label class="config-input-label">Selling Price (DA)</label>
      <input 
        type="number" 
        v-model.number="customPrice" 
        min="0" 
        class="search-field" 
        placeholder="e.g., 1500" 
      />
    </div>
  </div>
</div>

          <!-- STANDARD CONFIGURATION (WITH BOTTLE SELECTION) -->
          <div v-else class="flex-grow-section flex flex-col h-full">
            <div class="card-header-actions">
              <div class="title-with-badge">
                <h3 class="card-section-label">{{ t('pos.selectGlass') }}</h3>
                <span v-if="activeSelectedBottleName" class="selected-blue-pill">✓ {{ activeSelectedBottleName }}</span>
              </div>

              <div class="filter-strip-double-row">
                <div class="filter-strip">
                  <button type="button" :class="['filter-btn', { active: activeBottleSizeFilter === 'all' }]" @click="activeBottleSizeFilter = 'all'">{{ t('pos.allSizes') }}</button>
                  <button type="button" :class="['filter-btn', { active: activeBottleSizeFilter === 'small' }]" @click="activeBottleSizeFilter = 'small'">{{ t('pos.small') }}</button>
                  <button type="button" :class="['filter-btn', { active: activeBottleSizeFilter === 'medium' }]" @click="activeBottleSizeFilter = 'medium'">{{ t('pos.medium') }}</button>
                  <button type="button" :class="['filter-btn', { active: activeBottleSizeFilter === 'large' }]" @click="activeBottleSizeFilter = 'large'">{{ t('pos.large') }}</button>
                </div>
                <div class="filter-strip mt-2">
                  <button type="button" :class="['filter-btn', { active: activeBottlePriceFilter === 'all' }]" @click="activeBottlePriceFilter = 'all'">{{ t('pos.allPrices') }}</button>
                  <button type="button" :class="['filter-btn', { active: activeBottlePriceFilter === 'budget' }]" @click="activeBottlePriceFilter = 'budget'">{{ t('pos.budget') }}</button>
                  <button type="button" :class="['filter-btn', { active: activeBottlePriceFilter === 'premium' }]" @click="activeBottlePriceFilter = 'premium'">{{ t('pos.premium') }}</button>
                </div>
              </div>

              <input type="text" ref="bottleSearchInput" v-model="bottleSearchQuery" class="search-field" :placeholder="t('pos.searchGlass')" />
            </div>

       <div class="scrollable-grid-area">
  <div class="items-square-grid">
    <template v-for="b in filteredBottles" :key="b.id">
      <div 
        v-if="(b.stock || 0) > 0" 
        class="compact-item-card"
        :class="[
          selectedBottleId === b.id ? 'active-outline-emerald' : '',
          (b.stock || 0) < 5 ? 'low-stock-border' : ''
        ]"
        @click="selectedBottleId = b.id"
      >
        <div class="square-card-inner">
          <div class="compact-img">
            <img v-if="b.imagePath" :src="formatBottleImagePath(b.imagePath)" @error="handleImageError" alt="Bottle Asset" />
            <span v-else class="fallback-emoji">🍾</span>
            <span v-if="selectedBottleId === b.id" class="check-indicator">✓</span>
          </div>
          <div class="card-text-details">
            <p class="square-title">{{ b.name }}</p>
            
            <div class="square-split-meta">
              <span class="left-meta" :class="{ 'warning-text': (b.stock || 0) < 5 }">
                Qty: {{ b.stock || 0 }} ({{ b.capacityMl ?? 0 }}ml)
              </span>
              <span class="highlight-price">
                {{ b.baseRetailPrice ? parseFloat(b.baseRetailPrice).toFixed(0) : '0' }} DA
              </span>
            </div>

            <div class="extraction-subrow">
              <span class="extract-label">Extract:</span>
              <span class="extract-val">{{ ((b.capacityMl ?? 0) * (b.oilPercentage / 100 || 0.35)).toFixed(0) }}ml</span>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</div>
          </div>
        </div>

        <!-- ACTION FOOTER CONFIGURATION STRIP -->
        <div class="action-dock-strip">
          <div class="action-controls-left">
            <label for="quantity" class="multiplier-label">{{ t('pos.batchMultiplier') }}</label>
            <div class="qty-counter-module">
              <button type="button" @click="adjustQuickQuantity(-1)" class="counter-step" :disabled="quantity <= 1">−</button>
              <input id="quantity" type="number" v-model.number="quantity" min="1" class="qty-display-input" />
              <button type="button" @click="adjustQuickQuantity(1)" class="counter-step">＋</button>
            </div>

            <div class="fidelity-toggle">
              <input type="checkbox" id="fidelity-free" v-model="isFreeSale" class="custom-accent-checkbox" />
              <label for="fidelity-free" class="fidelity-label">{{ t('pos.fidelityFree') }}</label>
            </div>
          </div>
          <button @click="addItemToBasket" class="primary-action-btn" :disabled="!selectedProductId || (!withoutGlass && !selectedBottleId)">
            {{ t('pos.stageConfig') }}
          </button>
        </div>
      </section>

      <!-- RIGHT COLUMN: CURRENT BASKET LEDGER -->
      <section class="right-basket-column">
        <div class="basket-card-inner">
          <div class="basket-header">
            <h3 class="card-section-label">{{ t('pos.basketTitle') }}</h3>
            <span class="basket-badge" v-if="cart.length">{{ t('pos.linesActive', { count: cart.length }) }}</span>
          </div>
          
          <div class="scrollable-table-container">
            <table class="basket-table">
              <thead>
                <tr>
                  <th>{{ t('pos.formula') }}</th>
                  <th>{{ t('pos.cap') }}</th>
                  <th class="align-right">{{ t('pos.unitPrice') }}</th>
                  <th class="align-right">{{ t('pos.qty') }}</th>
                  <th class="align-right">{{ t('pos.total') }}</th>
                  <th class="align-center">{{ t('pos.void') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="cart.length === 0">
                  <td colspan="6" class="empty-state-cell">{{ t('pos.emptyBasket') }}</td>
                </tr>
                <tr v-for="(item, index) in cart" :key="index" class="basket-row">
                  <td class="formula-cell">
                    💧 {{ item.name }}
                    <span v-if="item.isFree" class="free-badge">FREE</span>
                    <span v-if="item.withoutGlass" class="free-badge !bg-amber-600">NO GLASS</span>
                  </td>
                  <td class="capacity-cell">{{ item.size }} ml</td>
                  <td class="price-cell align-right">
                    {{ item.isFree ? '0' : item.price }}
                  </td>
                  <td class="qty-cell align-right">×{{ item.quantitySold }}</td>
                  <td class="total-cell align-right">
                    {{ item.isFree ? '0' : (item.price * item.quantitySold).toLocaleString() }}
                  </td>
                  <td class="void-cell align-center">
                    <button @click="cart.splice(index, 1)" class="void-action-btn">✕</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="totals-dashboard-container" :class="{ 'totals-active': cart.length > 0 }">
            <span class="totals-label">{{ t('pos.aggregate') }}</span>
            <span class="totals-value">{{ cartTotalValuation.toLocaleString() }} DA</span>
          </div>

          <div class="checkout-footer-block">
            <button @click="checkout" class="checkout-grand-btn" :disabled="cart.length === 0">
              {{ t('pos.checkout') }}
            </button>
          </div>
        </div>
      </section>

    </div>
  </div>
</template>
<style scoped>
/* Page Layout Framework */
.pos-container {
  min-height: 100vh;
  background-color: #0f0f11;
  color: #f4f4f7;
  padding: 20px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  box-sizing: border-box;
}

.pos-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #2d2d34;
  padding-bottom: 16px;
  margin-bottom: 20px;
}

.pos-main-title {
  font-size: 24px;
  font-weight: 800;
  margin: 0;
  color: #ffffff;
}

.pos-subtitle {
  font-size: 12px;
  color: #8e8e9b;
  margin: 4px 0 0 0;
}

.shortcut-legend {
  display: flex;
  gap: 12px;
}

.legend-badge {
  font-size: 11px;
  background-color: #18181c;
  border: 1px solid #2d2d34;
  padding: 4px 10px;
  border-radius: 6px;
  color: #8e8e9b;
}

.legend-badge kbd {
  background-color: #222227;
  border: 1px solid #3f3f46;
  color: #ffffff;
  padding: 1px 4px;
  border-radius: 3px;
  font-size: 10px;
  font-family: monospace;
}

/* Grid Framework */
.pos-layout-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  height: auto;
}

@media (min-width: 1024px) {
  .pos-layout-grid {
    grid-template-columns: 1.25fr 1fr;
    height: calc(100vh - 110px);
  }
}

.left-selection-column {
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow: hidden;
  height: 100%;
}

.right-basket-column {
  height: 100%;
  overflow: hidden;
}

/* Custom Cards */
.control-card {
  background-color: #18181c;
  border: 1px solid #2d2d34;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.flex-grow-section {
  flex: 1;
}

.card-header-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}

.title-with-badge {
  display: flex;
  align-items: center;
  gap: 12px;
}

.card-section-label {
  margin: 0;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #8e8e9b;
}

.selected-green-pill {
  font-size: 11px;
  font-weight: 700;
  background-color: rgba(16, 185, 129, 0.15);
  color: #10b981;
  padding: 2px 10px;
  border-radius: 12px;
}

.selected-blue-pill {
  font-size: 11px;
  font-weight: 700;
  background-color: rgba(59, 130, 246, 0.15);
  color: #60a5fa;
  padding: 2px 10px;
  border-radius: 12px;
}

/* Dynamic Filter strips */
.filter-strip {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
}

.filter-strip-double-row {
  display: flex;
  flex-direction: column;
}

.filter-btn {
  background-color: #222227;
  border: 1px solid #2d2d34;
  color: #8e8e9b;
  font-size: 11px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.filter-btn:hover {
  border-color: #3f3f46;
  color: #f4f4f7;
}

.filter-btn.active {
  background-color: #2e2e38;
  border-color: #e4e4e7;
  color: #ffffff;
}

.vertical-divider {
  width: 1px;
  height: 14px;
  background-color: #2d2d34;
  margin: 0 4px;
}

/* Category Searchable Dropdown CSS */
.relative-dropdown {
  position: relative;
  z-index: 1000;
}

.custom-dropdown-select {
  background-color: #222227;
  border: 1px solid #2d2d34;
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 11px;
  font-weight: 600;
  color: #ffffff;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  min-width: 140px;
  user-select: none;
}

.dropdown-caret {
  font-size: 8px;
  color: #8e8e9b;
  transition: transform 0.2s ease;
}

.dropdown-caret.rotated {
  transform: rotate(180deg);
}

.dropdown-menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  width: 200px;
  background-color: #18181c;
  border: 1px solid #2d2d34;
  border-radius: 8px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4);
  z-index: 1050;
  overflow: hidden;
}

.dropdown-search-box {
  padding: 8px;
  border-bottom: 1px solid #2d2d34;
  position: relative;
  background-color: #1a1a1f;
}

.search-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 10px;
  color: #8e8e9b;
}

.dropdown-search-input {
  width: 100%;
  background-color: #222227;
  border: 1px solid #2d2d34;
  border-radius: 4px;
  padding: 4px 8px 4px 24px;
  font-size: 11px;
  color: #ffffff;
  outline: none;
  box-sizing: border-box;
}

.dropdown-list-items {
  max-height: 160px;
  overflow-y: auto;
  margin: 0;
  padding: 4px 0;
  list-style: none;
}

.dropdown-option {
  padding: 6px 12px;
  font-size: 11px;
  color: #f4f4f7;
  cursor: pointer;
  transition: background-color 0.1s ease;
}

.dropdown-option:hover {
  background-color: #222227;
}

.dropdown-option.active-option {
  background-color: #10b981;
  color: #052e16 !important;
  font-weight: 700;
}

.dropdown-no-results {
  padding: 10px;
  font-size: 11px;
  color: #8e8e9b;
  text-align: center;
  font-style: italic;
}

/* Inputs */
.search-field {
  width: 100%;
  background-color: #222227;
  border: 1px solid #2d2d34;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 13px;
  color: #ffffff;
  outline: none;
  box-sizing: border-box;
}

.search-field::placeholder {
  color: #4b4b52;
}

/* Scroll Area Grid */
.scrollable-grid-area {
  flex: 1;
  overflow-y: auto;
  padding-right: 4px;
}

.items-square-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 10px;
}

/* Card Styling Matching Glass Section Perfectly */
.compact-item-card {
  background-color: #1c1c22;
  border: 1px solid #2d2d34;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
  position: relative;
}

.compact-item-card:hover {
  border-color: #4b4b52;
}

.compact-item-card.active-outline-emerald {
  border-color: #10b981;
  background-color: rgba(16, 185, 129, 0.04);
}

.compact-item-card.low-stock-border {
  border-color: rgba(245, 158, 11, 0.4);
}

/* Shrunk height and padding adjustments for OIL to look identical to GLASS */
.oil-card-compact .square-card-inner {
  padding: 10px; /* Reduced from large padding */
  display: flex;
  flex-direction: column;
  gap: 8px; /* Standardize internal structural gap */
}

.square-card-inner {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* Height constraints forced on card media */
.compact-img {
  height: 74px !important; /* EXACT height matches glassware */
  border-radius: 6px;
  overflow: hidden;
  position: relative;
  background-color: #222227;
  display: flex;
  align-items: center;
  justify-content: center;
}

.compact-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.check-indicator {
  position: absolute;
  top: 4px;
  right: 4px;
  background-color: #10b981;
  color: #ffffff;
  font-size: 9px;
  font-weight: 800;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.fallback-emoji {
  font-size: 24px;
}

/* Content descriptions inside card grid */
.card-text-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.square-title {
  font-size: 12px;
  font-weight: 700;
  margin: 0;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Badge Layout styling */
.badges-row {
  display: flex;
  gap: 4px;
  overflow: hidden;
  flex-wrap: wrap;
}

.mini-category-badge {
  font-size: 9px;
  font-weight: 700;
  padding: 2px 4px;
  border-radius: 4px;
  border: 1px solid;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 55px;
}

.square-split-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 10px;
}

.left-meta {
  color: #8e8e9b;
}

.left-meta.warning-text {
  color: #f59e0b;
  font-weight: 700;
}

.right-meta-badge {
  background-color: #222227;
  color: #94a3b8;
  font-weight: 700;
  padding: 2px 4px;
  border-radius: 4px;
  font-family: monospace;
  font-size: 9px;
}

.highlight-price {
  color: #f59e0b;
  font-weight: 700;
}

.extraction-subrow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px dashed #222227;
  padding-top: 4px;
  font-size: 9px;
}

.extract-label {
  color: #8e8e9b;
}

.extract-val {
  font-family: monospace;
  color: #60a5fa;
  font-weight: 700;
}

/* Bottom Actions Strip */
.action-dock-strip {
  background-color: #18181c;
  border: 1px solid #2d2d34;
  border-radius: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 12px 16px;
}

.action-controls-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.multiplier-label {
  font-size: 11px;
  font-weight: 700;
  color: #8e8e9b;
}

.qty-counter-module {
  display: flex;
  align-items: center;
  background-color: #222227;
  border: 1px solid #2d2d34;
  border-radius: 6px;
  overflow: hidden;
}

.counter-step {
  background-color: transparent;
  border: none;
  color: #f4f4f7;
  font-size: 14px;
  width: 32px;
  height: 32px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.counter-step:hover:not(:disabled) {
  background-color: #2d2d34;
}

.counter-step:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

.qty-display-input {
  background-color: transparent;
  border: none;
  width: 44px;
  text-align: center;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  outline: none;
}

.fidelity-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
}

.custom-accent-checkbox {
  accent-color: #10b981;
  cursor: pointer;
}

.fidelity-label {
  font-size: 11px;
  font-weight: 700;
  color: #f4f4f7;
  cursor: pointer;
  user-select: none;
}

.primary-action-btn {
  font-size: 11px;
  font-weight: 700;
  padding: 8px 16px;
  border-radius: 6px;
  cursor: pointer;
  border: none;
  background-color: #10b981;
  color: #052e16;
  transition: all 0.15s ease;
}

.primary-action-btn:hover:not(:disabled) {
  background-color: #059669;
}

.primary-action-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* Basket Side Structure */
.basket-card-inner {
  background-color: #18181c;
  border: 1px solid #2d2d34;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  height: 100%;
  box-sizing: border-box;
}

.basket-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.basket-badge {
  font-size: 9px;
  background-color: #222227;
  color: #f59e0b;
  padding: 2px 6px;
  border-radius: 4px;
  font-family: monospace;
  font-weight: 700;
}

.scrollable-table-container {
  flex: 1;
  overflow-y: auto;
  padding-right: 4px;
}

.basket-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.basket-table th {
  color: #8e8e9b;
  font-size: 9px;
  text-transform: uppercase;
  font-weight: 700;
  padding-bottom: 8px;
  border-bottom: 1px solid #2d2d34;
  text-align: left;
}

.basket-table th.align-right, .basket-table td.align-right {
  text-align: right;
}

.basket-table th.align-center, .basket-table td.align-center {
  text-align: center;
}

.empty-state-cell {
  text-align: center;
  color: #8e8e9b;
  font-style: italic;
  padding: 40px 0;
}

.basket-row:hover {
  background-color: #1c1c22;
}

.basket-row td {
  padding: 10px 0;
  border-bottom: 1px solid #202025;
}

.formula-cell {
  font-weight: 700;
  color: #ffffff;
}

.free-badge {
  font-size: 8px;
  font-weight: 800;
  background-color: #f43f5e;
  color: #ffffff;
  padding: 1px 4px;
  border-radius: 3px;
  margin-left: 6px;
}

.capacity-cell {
  font-family: monospace;
  color: #8e8e9b;
}

.price-cell {
  font-family: monospace;
  color: #8e8e9b;
}

.qty-cell {
  font-family: monospace;
  font-weight: 700;
  color: #10b981;
}

.total-cell {
  font-family: monospace;
  color: #ffffff;
  font-weight: 700;
}

.void-action-btn {
  background-color: transparent;
  border: none;
  color: #8e8e9b;
  cursor: pointer;
  font-size: 11px;
  transition: color 0.1s ease;
}

.void-action-btn:hover {
  color: #f43f5e;
}

/* Totals and Checkout Footer */
.totals-dashboard-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: #222227;
  border: 1px solid #2d2d34;
  padding: 12px 16px;
  border-radius: 8px;
  margin-top: 12px;
}

.totals-dashboard-container.totals-active {
  border-color: #10b981;
}

.totals-label {
  font-size: 11px;
  font-weight: 700;
  color: #8e8e9b;
  text-transform: uppercase;
}

.totals-value {
  font-size: 18px;
  font-weight: 800;
  color: #ffffff;
  font-family: monospace;
}

.checkout-footer-block {
  margin-top: 12px;
}

.checkout-grand-btn {
  width: 100%;
  font-size: 11px;
  font-weight: 700;
  padding: 10px;
  border-radius: 8px;
  border: none;
  background-color: #10b981;
  color: #052e16;
  cursor: pointer;
  transition: all 0.15s ease;
}

.checkout-grand-btn:hover:not(:disabled) {
  background-color: #059669;
}

.checkout-grand-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* Notifications */
.toast-notification {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background-color: #14532d;
  border: 1px solid #166534;
  color: #bbf7d0;
  padding: 12px 20px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 2000;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
}

.toast-check {
  background-color: #16a34a;
  color: #ffffff;
  border-radius: 50%;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
}

/* Animations */
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.dropdown-fade-enter-active, .dropdown-fade-leave-active {
  transition: opacity 0.1s ease, transform 0.1s ease;
}
.dropdown-fade-enter-from, .dropdown-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
/* ==========================================
   Manual Pour ("Without Glass") Config Block
   ========================================== */

/* The main outer wrapper replacing standard utility-only padding */
.without-glass-config-panel {
  padding: 16px;
  background-color: #18181c; /* Matches .control-card background */
  border: 1px solid #2d2d34; /* Matches control border */
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 16px;
}

/* Accent border left to emphasize this is a manual override state */
.without-glass-config-panel.override-accent {
  border-left: 3px solid #60a5fa; /* Blue accent border to make it distinct */
}

/* Small helper / instruction text styling */
.config-helper-desc {
  font-size: 11px;
  color: #8e8e9b;
  margin: 4px 0 0 0;
  line-height: 1.4;
}

/* Two-column layout matching standard grid specs */
.config-inputs-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

@media (min-width: 640px) {
  .config-inputs-row {
    grid-template-columns: 1fr 1fr;
  }
}

/* Numeric label layout styling */
.config-input-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.config-input-label {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #8e8e9b;
}

/* Explicit focus overrides for the inputs to match your emerald/green accents */
.config-input-group .search-field:focus {
  border-color: #10b981;
  box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.2);
}
</style>