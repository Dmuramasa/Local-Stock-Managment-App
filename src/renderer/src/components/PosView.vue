<script setup>
import {
  ref,
  computed,
  onMounted,
  onActivated,
  onDeactivated,
  onBeforeUnmount,
  nextTick
} from 'vue'
import { useI18n } from 'vue-i18n'

import {
  Droplets,
  FlaskConical,
  Search,
  Check,
  Package,
  Beaker,
  ShoppingBasket,
  Trash2,
  Plus,
  Minus,
  CheckCircle2,
  CreditCard,
  Info,
  AlertTriangle,
  Gift,
  ChevronDown,
  X,
  LoaderCircle
} from 'lucide-vue-next'

const { t } = useI18n()
console.log('POS SCRIPT SETUP EXECUTED')

// ======================================================
// DATA
// ======================================================

const products = ref([])
const bottles = ref([])
const categories = ref([])

const isLoading = ref(false)
const isCheckingOut = ref(false)

// ======================================================
// SEARCH
// ======================================================

const oilSearchQuery = ref('')
const bottleSearchQuery = ref('')

const oilSearchInput = ref(null)
const bottleSearchInput = ref(null)

// ======================================================
// OIL FILTERS
// ======================================================

const activeOilStatus = ref('all')
const activeOilStandard = ref('all')
const activeOilCategory = ref('all')

// ======================================================
// CATEGORY DROPDOWN
// ======================================================

const showCategoryDropdown = ref(false)
const categorySearchQuery = ref('')

const categoryDropdownRef = ref(null)
const categorySearchInputRef = ref(null)

// ======================================================
// BOTTLE FILTERS
// ======================================================

const activeBottleSizeFilter = ref('all')
const activeBottlePriceFilter = ref('all')

// ======================================================
// CURRENT SELECTION
// ======================================================

const selectedProductId = ref(null)
const selectedBottleId = ref(null)

const quantity = ref(1)
const isFreeSale = ref(false)

// ======================================================
// CUSTOM POUR
// ======================================================

const withoutGlass = ref(false)
const customCapacityMl = ref(30)
const customPrice = ref(1500)

// ======================================================
// CART
// ======================================================

const cart = ref([])

// ======================================================
// NOTIFICATIONS
// ======================================================

const alertInfo = ref('')
const alertType = ref('success')

let toastTimeout = null

const triggerToast = (message, type = 'success') => {
  alertInfo.value = message
  alertType.value = type

  if (toastTimeout) {
    clearTimeout(toastTimeout)
  }

  toastTimeout = setTimeout(() => {
    alertInfo.value = ''
  }, 3000)
}

const clearToast = () => {
  if (toastTimeout) {
    clearTimeout(toastTimeout)
    toastTimeout = null
  }
}

// ======================================================
// ASSETS
// ======================================================

const standardOilImage = new URL('../assets/oilImage.jpg', import.meta.url).href

// ======================================================
// DETAILS MODAL
// ======================================================

const showDetailsModal = ref(false)
const activeDetailsType = ref(null)
const detailsItem = ref(null)

const openDetails = (item, type, event) => {
  event.stopPropagation()

  detailsItem.value = item
  activeDetailsType.value = type
  showDetailsModal.value = true
}

// ======================================================
// API DATA LOADING
// ======================================================

const loadProducts = async () => {
  const response = await window.api.getProducts()

  console.log('Products response:', response)

  if (response?.success) {
    products.value = response.data || []
  }
}

const loadBottles = async () => {
  const response = await window.api.getBottles()

  if (!response?.success) return

  const rawBottles = response.data || []

  const processedBottles = await Promise.all(
    rawBottles.map(async (bottle) => {
      if (!bottle.imagePath || bottle.imagePath.startsWith('data:image/')) {
        return bottle
      }

      const imageResponse = await window.api.readImageBase64(bottle.imagePath)

      return {
        ...bottle,
        imagePath: imageResponse?.success ? imageResponse.data : null
      }
    })
  )

  bottles.value = processedBottles
}

const loadCategories = async () => {
  const response = await window.api.getCategories()

  if (response?.success) {
    categories.value = response.data || []
  }
}

const loadPosData = async () => {
  isLoading.value = true

  try {
    await Promise.all([loadProducts(), loadBottles(), loadCategories()])
  } catch (error) {
    console.error('POS loading error:', error)

    triggerToast('Unable to load POS data. Please try again.', 'error')
  } finally {
    isLoading.value = false
  }
}

// ======================================================
// GLOBAL KEYBOARD SHORTCUTS
// ======================================================

const handleGlobalShortcuts = (event) => {
  if (event.altKey && event.key.toLowerCase() === 'o') {
    event.preventDefault()
    oilSearchInput.value?.focus()
  }

  if (event.altKey && event.key.toLowerCase() === 'g') {
    event.preventDefault()
    bottleSearchInput.value?.focus()
  }

  if (event.ctrlKey && event.key === 'Enter') {
    event.preventDefault()

    if (cart.value.length > 0) {
      checkout()
    }
  }

  if (event.key === 'Escape') {
    showCategoryDropdown.value = false
    showDetailsModal.value = false
  }
}

// ======================================================
// OUTSIDE CLICK
// ======================================================

const handleOutsideClick = (event) => {
  if (categoryDropdownRef.value && !categoryDropdownRef.value.contains(event.target)) {
    showCategoryDropdown.value = false
  }
}

// ======================================================
// COMPONENT LIFECYCLE
// ======================================================

onMounted(() => {
  console.log('POS VIEW MOUNTED')
})

const registerListeners = () => {
  window.addEventListener('keydown', handleGlobalShortcuts)
  document.addEventListener('click', handleOutsideClick)
}

const removeListeners = () => {
  window.removeEventListener('keydown', handleGlobalShortcuts)
  document.removeEventListener('click', handleOutsideClick)
}

// Normal component mounting
onMounted(async () => {
  console.log('POS component mounted!')

  registerListeners()
  await loadPosData()
})

// Only needed if this component is inside KeepAlive
onActivated(() => {
  registerListeners()
})

// When deactivated by KeepAlive
onDeactivated(() => {
  removeListeners()
})

onBeforeUnmount(() => {
  removeListeners()
  clearToast()
})

// ======================================================
// CATEGORY FILTERING
// ======================================================

const filteredCategoriesList = computed(() => {
  const query = categorySearchQuery.value.trim().toLowerCase()

  if (!query) return categories.value

  return categories.value.filter((category) => category.name.toLowerCase().includes(query))
})

const selectedCategoryLabel = computed(() => {
  if (activeOilCategory.value === 'all') {
    return t('pos.allCats')
  }

  const category = categories.value.find((item) => String(item.id) === activeOilCategory.value)

  return category?.name || t('pos.allCats')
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

const selectCategoryOption = (value) => {
  activeOilCategory.value = value
  showCategoryDropdown.value = false
}

// ======================================================
// IMAGE HELPERS
// ======================================================

const formatBottleImagePath = (rawPath) => {
  if (!rawPath) return ''

  if (rawPath.startsWith('data:image/')) {
    return rawPath
  }

  const cleanPath = rawPath.replace(/\\/g, '/').replace(/^file:\/\//i, '')

  return `file://${cleanPath}`
}

const handleImageError = (event) => {
  event.target.style.opacity = '0.2'
}

// ======================================================
// FILTERED OILS
// ======================================================

const filteredOils = computed(() => {
  let result = [...products.value]

  if (activeOilStatus.value === 'healthy') {
    result = result.filter((p) => (p.stockMl || 0) >= 500)
  } else if (activeOilStatus.value === 'low') {
    result = result.filter((p) => (p.stockMl || 0) < 500)
  }

  if (activeOilStandard.value === 'std1') {
    result = result.filter((p) => p.priceMultiplier === 1 || p.grade === 'standard-1')
  } else if (activeOilStandard.value === 'std2') {
    result = result.filter((p) => p.priceMultiplier === 2 || p.grade === 'standard-2')
  } else if (activeOilStandard.value === 'std3') {
    result = result.filter((p) => p.priceMultiplier === 3 || p.grade === 'standard-3')
  }

  if (activeOilCategory.value !== 'all') {
    const targetId = Number(activeOilCategory.value)

    result = result.filter((p) => p.categories?.some((category) => category.id === targetId))
  }

  const query = oilSearchQuery.value.trim().toLowerCase()

  if (query) {
    result = result.filter((p) => p.name.toLowerCase().includes(query))
  }

  return result.slice(0, 10)
})

// ======================================================
// FILTERED BOTTLES
// ======================================================

const filteredBottles = computed(() => {
  let result = [...bottles.value]

  if (activeBottleSizeFilter.value === 'small') {
    result = result.filter((b) => b.capacityMl <= 30)
  } else if (activeBottleSizeFilter.value === 'medium') {
    result = result.filter((b) => b.capacityMl > 30 && b.capacityMl <= 100)
  } else if (activeBottleSizeFilter.value === 'large') {
    result = result.filter((b) => b.capacityMl > 100)
  }

  if (activeBottlePriceFilter.value === 'budget') {
    result = result.filter((b) => Number(b.baseRetailPrice || 0) <= 100)
  } else if (activeBottlePriceFilter.value === 'premium') {
    result = result.filter((b) => Number(b.baseRetailPrice || 0) > 100)
  }

  const query = bottleSearchQuery.value.trim().toLowerCase()

  if (query) {
    result = result.filter((b) => b.name.toLowerCase().includes(query))
  }

  return result.slice(0, 10)
})

// ======================================================
// SELECTED ITEM INFORMATION
// ======================================================

const activeSelectedOilName = computed(() => {
  const product = products.value.find((p) => p.id === selectedProductId.value)

  return product?.name || null
})

const activeSelectedBottleName = computed(() => {
  if (withoutGlass.value) {
    return `Custom (${customCapacityMl.value}ml / No Glass)`
  }

  const bottle = bottles.value.find((b) => b.id === selectedBottleId.value)

  return bottle ? `${bottle.name} (${bottle.capacityMl}ml)` : null
})

// ======================================================
// CART CALCULATIONS
// ======================================================

const cartTotalValuation = computed(() => {
  return cart.value.reduce(
    (sum, item) => sum + (item.isFree ? 0 : item.price * item.quantitySold),
    0
  )
})

const currentStagedVolumeOfProduct = (productId) => {
  return cart.value
    .filter((item) => item.productId === productId)
    .reduce((total, item) => total + item.size * item.quantitySold, 0)
}

const currentStagedBottleQuantity = (bottleId) => {
  return cart.value
    .filter((item) => item.bottleId === bottleId)
    .reduce((total, item) => total + item.quantitySold, 0)
}

// ======================================================
// VALIDATION
// ======================================================

const validateConfiguration = () => {
  if (!selectedProductId.value) {
    triggerToast('Please select an oil product.', 'error')
    return false
  }

  if (!Number.isInteger(quantity.value) || quantity.value < 1) {
    triggerToast('Quantity must be a positive integer.', 'error')
    return false
  }

  if (withoutGlass.value) {
    if (!Number.isFinite(Number(customCapacityMl.value)) || Number(customCapacityMl.value) <= 0) {
      triggerToast('Invalid custom volume.', 'error')
      return false
    }

    if (!Number.isFinite(Number(customPrice.value)) || Number(customPrice.value) < 0) {
      triggerToast('Invalid selling price.', 'error')
      return false
    }
  } else if (!selectedBottleId.value) {
    triggerToast('Please select a bottle.', 'error')
    return false
  }

  return true
}

// ======================================================
// ADD ITEM TO BASKET
// ======================================================

const addItemToBasket = () => {
  if (!validateConfiguration()) return

  const product = products.value.find((p) => p.id === selectedProductId.value)

  if (!product) return

  let bottle = null
  let unitPrice = 0
  let incomingVolume = 0

  if (withoutGlass.value) {
    unitPrice = isFreeSale.value ? 0 : Number(customPrice.value)

    incomingVolume = Number(customCapacityMl.value) * quantity.value
  } else {
    bottle = bottles.value.find((b) => b.id === selectedBottleId.value)

    if (!bottle) return

    unitPrice = isFreeSale.value
      ? 0
      : Number(bottle.baseRetailPrice || 0) *
        Number(product.priceMultiplier || 1)

    incomingVolume = Number(bottle.capacityMl) * quantity.value
  }

  // Validate oil inventory

  const existingVolume = currentStagedVolumeOfProduct(product.id)

  const requiredVolume = incomingVolume + existingVolume

  const availableOil = Number(product.stockMl || 0)

  if (requiredVolume > availableOil) {
    triggerToast(`Insufficient oil stock. Available: ${availableOil} ml`, 'error')
    return
  }

  // Validate bottle inventory

  if (!withoutGlass.value) {
    const existingBottleQuantity = currentStagedBottleQuantity(bottle.id)

    const requiredBottleQuantity = existingBottleQuantity + quantity.value

    const availableBottles = Number(bottle.stock || 0)

    if (requiredBottleQuantity > availableBottles) {
      triggerToast(`Insufficient bottle stock. Available: ${availableBottles}`, 'error')
      return
    }
  }

  // Find matching cart configuration

  const matchingIndex = cart.value.findIndex(
    (item) =>
      item.productId === product.id &&
      item.bottleId === (withoutGlass.value ? null : bottle.id) &&
      item.withoutGlass === withoutGlass.value &&
      item.isFree === isFreeSale.value &&
      item.size ===
        (withoutGlass.value ? Number(customCapacityMl.value) : Number(bottle.capacityMl)) &&
      item.price === unitPrice
  )

  if (matchingIndex !== -1) {
    cart.value[matchingIndex].quantitySold += quantity.value
  } else {
    cart.value.push({
      productId: product.id,
      bottleId: withoutGlass.value ? null : bottle.id,

      quantitySold: quantity.value,

      name: product.name,

      size: withoutGlass.value ? Number(customCapacityMl.value) : Number(bottle.capacityMl),

      price: unitPrice,

      isFree: isFreeSale.value,
      withoutGlass: withoutGlass.value,

      customCapacityMl: withoutGlass.value ? Number(customCapacityMl.value) : null,

      customPrice: withoutGlass.value ? Number(customPrice.value) : null
    })
  }

  triggerToast(
    t('pos.addSuccess', {
      name: `${product.name}${isFreeSale.value ? ' (Free Reward)' : ''}`
    })
  )

  // Reset configuration

  selectedProductId.value = null
  selectedBottleId.value = null

  quantity.value = 1
  isFreeSale.value = false
  withoutGlass.value = false
}

// ======================================================
// QUANTITY CONTROLS
// ======================================================

const adjustQuickQuantity = (amount) => {
  quantity.value = Math.max(1, Math.floor(Number(quantity.value) || 1) + amount)
}

const removeCartItem = (index) => {
  cart.value.splice(index, 1)
}

// ======================================================
// CHECKOUT
// ======================================================

const checkout = async () => {
  if (cart.value.length === 0 || isCheckingOut.value) {
    return
  }

  isCheckingOut.value = true

  try {
    // Prepare payload

    const cleanPayload = cart.value.map((item) => ({
      productId: item.productId,
      bottleId: item.bottleId,
      quantitySold: item.quantitySold,
      isFree: item.isFree || false,
      withoutGlass: item.withoutGlass || false,
      customCapacityMl: item.customCapacityMl,
      customPrice: item.customPrice
    }))

    // Read existing settings

    const currentStockMl = Number(localStorage.getItem('setting_alcohol_stock')) || 10000

    const settingsPayload = {
      alcoholPricePerLiter: Number(localStorage.getItem(' ')) || 1200,

      defaultOilPercentage: Number(localStorage.getItem('setting_oil_percentage')) || 20,

      alcoholStockMl: currentStockMl
    }

    // Submit sale

    const response = await window.api.logSale({
      cartItems: cleanPayload,
      settings: settingsPayload
    })

    if (!response?.success) {
      triggerToast(response?.error || 'Could not complete sale.', 'error')
      return
    }

    // Sale successful

    cart.value = []

    // Synchronize alcohol stock from backend response

    const alcoholUsed = Number(response.data?.totalAlcoholUsedMl) || 0

    if (alcoholUsed > 0) {
      const newStock = Math.max(0, currentStockMl - alcoholUsed)

      localStorage.setItem('setting_alcohol_stock', newStock.toFixed(1))
    }

    // Refresh inventory

    await Promise.all([loadProducts(), loadBottles()])

    triggerToast(t('pos.saleSuccess'))
  } catch (error) {
    console.error('Checkout error:', error)

    triggerToast('An unexpected error occurred during checkout.', 'error')
  } finally {
    isCheckingOut.value = false
  }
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
        <span class="toast-check">
          <CheckCircle2 :size="16" />
        </span>
        {{ alertInfo }}
      </div>
    </transition>

    <div class="pos-layout-grid">
      <!-- LEFT COLUMN -->
      <section class="left-selection-column">
        <!-- OIL SELECTION -->
        <div class="control-card flex-grow-section oil-selection-card">
          <div class="card-header-actions">
            <div class="title-with-badge">
              <h3 class="card-section-label">{{ t('pos.selectOil') }}</h3>

              <span v-if="activeSelectedOilName" class="selected-green-pill">
                <Check :size="12" />
                {{ activeSelectedOilName }}
              </span>
            </div>

            <div class="filter-strip">
              <button
                type="button"
                :class="['filter-btn', { active: activeOilStatus === 'all' }]"
                @click="activeOilStatus = 'all'"
              >
                {{ t('pos.all') }}
              </button>

              <button
                type="button"
                :class="['filter-btn', { active: activeOilStatus === 'healthy' }]"
                @click="activeOilStatus = 'healthy'"
              >
                {{ t('pos.healthy') }}
              </button>

              <button
                type="button"
                :class="['filter-btn', { active: activeOilStatus === 'low' }]"
                @click="activeOilStatus = 'low'"
              >
                {{ t('pos.lowStock') }}
              </button>

              <div class="vertical-divider"></div>

              <button
                type="button"
                :class="['filter-btn', { active: activeOilStandard === 'std1' }]"
                @click="activeOilStandard = 'std1'"
              >
                {{ t('pos.std1') }}
              </button>

              <button
                type="button"
                :class="['filter-btn', { active: activeOilStandard === 'std2' }]"
                @click="activeOilStandard = 'std2'"
              >
                {{ t('pos.std2') }}
              </button>

              <button
                type="button"
                :class="['filter-btn', { active: activeOilStandard === 'std3' }]"
                @click="activeOilStandard = 'std3'"
              >
                {{ t('pos.std3') }}
              </button>

              <div class="vertical-divider"></div>

              <!-- CATEGORY DROPDOWN -->
              <div class="relative-dropdown" ref="categoryDropdownRef">
                <div class="custom-dropdown-select" @click="toggleCategoryDropdown">
                  <span>{{ selectedCategoryLabel }}</span>

                  <ChevronDown
                    :size="14"
                    class="dropdown-caret"
                    :class="{ rotated: showCategoryDropdown }"
                  />
                </div>

                <transition name="dropdown-fade">
                  <div v-if="showCategoryDropdown" class="dropdown-menu">
                    <div class="dropdown-search-box">
                      <Search :size="14" class="search-icon" />

                      <input
                        ref="categorySearchInputRef"
                        v-model="categorySearchQuery"
                        type="text"
                        placeholder="Search categories..."
                        class="dropdown-search-input"
                        @click.stop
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
                        :style="{
                          color: activeOilCategory === String(cat.id) ? '#ffffff' : cat.color
                        }"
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

            <!-- OIL SEARCH -->
            <div class="search-input-wrapper">
              <Search :size="16" class="search-input-icon" />

              <input
                type="text"
                ref="oilSearchInput"
                v-model="oilSearchQuery"
                class="search-field search-with-icon"
                :placeholder="t('pos.searchOils')"
              />
            </div>
          </div>

          <!-- OIL GRID -->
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

                      <span v-if="selectedProductId === p.id" class="check-indicator">
                        <Check :size="11" :strokeWidth="3" />
                      </span>
                    </div>

                    <div class="card-text-details">
                      <p class="square-title">{{ p.name }}</p>

                      <div v-if="p.categories && p.categories.length" class="badges-row">
                        <span
                          v-for="cat in p.categories.slice(0, 2)"
                          :key="cat.id"
                          class="mini-category-badge"
                          :style="{
                            color: cat.color,
                            borderColor: cat.color,
                            backgroundColor: cat.color + '15'
                          }"
                        >
                          {{ cat.name }}
                        </span>
                      </div>

                      <div class="square-split-meta">
                        <span class="left-meta" :class="{ 'warning-text': (p.stockMl || 0) < 30 }">
                          {{ p.stockMl ? p.stockMl.toFixed(0) : '0' }} ml left
                        </span>

                        <span class="right-meta-badge">
                          {{
                            p.grade
                              ? p.grade.replace('standard-', 'ST-')
                              : `Cat ${p.standardCategory || 1}`
                          }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
            </div>
          </div>
        </div>

        <!-- SALE MODE SELECTOR -->
        <div
          class="control-card sale-mode-selector py-3 px-4 flex flex-row items-center gap-8 border-b border-gray-100"
        >
          <span class="sale-mode-label">
            {{ t('pos.saleType') }}
          </span>

          <div class="filter-strip flex gap-2">
            <button
              type="button"
              class="filter-btn sale-mode-btn"
              :class="{ active: !withoutGlass }"
              @click="withoutGlass = false"
            >
              <Package :size="15" />
              {{ t('pos.standardGlass', 'With Bottle') }}
            </button>

            <button
              type="button"
              class="filter-btn sale-mode-btn"
              :class="{ active: withoutGlass }"
              @click="withoutGlass = true"
            >
              <Beaker :size="15" />
              {{ t('pos.withoutGlass', 'Without Glass') }}
            </button>
          </div>
        </div>

        <!-- BOTTLE OR MANUAL POUR CONFIGURATION -->
        <div class="control-card flex-grow-section bottle-selection-card">
          <!-- MANUAL POUR -->
          <div v-if="withoutGlass" class="without-glass-config-panel override-accent">
            <div class="card-header-actions" style="margin-bottom: 0">
              <h3 class="card-section-label">Configure Manual Pour Formula</h3>

              <p class="config-helper-desc">
                Pouring concentrate straight to a client container without deducting glass inventory
                stock.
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

          <!-- STANDARD BOTTLE SELECTION -->
          <div v-else class="flex-grow-section flex flex-col h-full min-h-0">
            <div class="card-header-actions">
              <div class="title-with-badge">
                <h3 class="card-section-label">{{ t('pos.selectGlass') }}</h3>

                <span v-if="activeSelectedBottleName" class="selected-blue-pill">
                  <Check :size="12" />
                  {{ activeSelectedBottleName }}
                </span>
              </div>

              <div class="filter-strip-double-row">
                <div class="filter-strip">
                  <button
                    type="button"
                    :class="['filter-btn', { active: activeBottleSizeFilter === 'all' }]"
                    @click="activeBottleSizeFilter = 'all'"
                  >
                    {{ t('pos.allSizes') }}
                  </button>

                  <button
                    type="button"
                    :class="['filter-btn', { active: activeBottleSizeFilter === 'small' }]"
                    @click="activeBottleSizeFilter = 'small'"
                  >
                    {{ t('pos.small') }}
                  </button>

                  <button
                    type="button"
                    :class="['filter-btn', { active: activeBottleSizeFilter === 'medium' }]"
                    @click="activeBottleSizeFilter = 'medium'"
                  >
                    {{ t('pos.medium') }}
                  </button>

                  <button
                    type="button"
                    :class="['filter-btn', { active: activeBottleSizeFilter === 'large' }]"
                    @click="activeBottleSizeFilter = 'large'"
                  >
                    {{ t('pos.large') }}
                  </button>
                </div>

                <div class="filter-strip mt-2">
                  <button
                    type="button"
                    :class="['filter-btn', { active: activeBottlePriceFilter === 'all' }]"
                    @click="activeBottlePriceFilter = 'all'"
                  >
                    {{ t('pos.allPrices') }}
                  </button>

                  <button
                    type="button"
                    :class="['filter-btn', { active: activeBottlePriceFilter === 'budget' }]"
                    @click="activeBottlePriceFilter = 'budget'"
                  >
                    {{ t('pos.budget') }}
                  </button>

                  <button
                    type="button"
                    :class="['filter-btn', { active: activeBottlePriceFilter === 'premium' }]"
                    @click="activeBottlePriceFilter = 'premium'"
                  >
                    {{ t('pos.premium') }}
                  </button>
                </div>
              </div>

              <!-- BOTTLE SEARCH -->
              <div class="search-input-wrapper">
                <Search :size="16" class="search-input-icon" />

                <input
                  type="text"
                  ref="bottleSearchInput"
                  v-model="bottleSearchQuery"
                  class="search-field search-with-icon"
                  :placeholder="t('pos.searchGlass')"
                />
              </div>
            </div>

            <!-- BOTTLE GRID -->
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
                        <img
                          v-if="b.imagePath"
                          :src="formatBottleImagePath(b.imagePath)"
                          @error="handleImageError"
                          alt="Bottle Asset"
                        />

                        <div v-else class="fallback-emoji">
                          <Package :size="30" :strokeWidth="1.5" />
                        </div>

                        <span v-if="selectedBottleId === b.id" class="check-indicator">
                          <Check :size="11" :strokeWidth="3" />
                        </span>
                      </div>

                      <div class="card-text-details">
                        <p class="square-title">{{ b.name }}</p>

                        <div class="square-split-meta">
                          <span class="left-meta" :class="{ 'warning-text': (b.stock || 0) < 5 }">
                            Qty: {{ b.stock || 0 }} ({{ b.capacityMl ?? 0 }}ml)
                          </span>

                          <span class="highlight-price">
                            {{
                              b.baseRetailPrice ? parseFloat(b.baseRetailPrice).toFixed(0) : '0'
                            }}
                            DA
                          </span>
                        </div>

                        <div class="extraction-subrow">
                          <span class="extract-label">Extract:</span>

                          <span class="extract-val">
                            {{
                              ((b.capacityMl ?? 0) * (b.oilPercentage / 100 || 0.35)).toFixed(0)
                            }}ml
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </template>
              </div>
            </div>
          </div>
        </div>

        <!-- ACTION FOOTER -->
        <div class="action-dock-strip">
          <div class="action-controls-left">
            <label for="quantity" class="multiplier-label">
              {{ t('pos.batchMultiplier') }}
            </label>

            <div class="qty-counter-module">
              <button
                type="button"
                @click="adjustQuickQuantity(-1)"
                class="counter-step"
                :disabled="quantity <= 1"
                aria-label="Decrease quantity"
              >
                <Minus :size="14" />
              </button>

              <input
                id="quantity"
                type="number"
                v-model.number="quantity"
                min="1"
                class="qty-display-input"
              />

              <button
                type="button"
                @click="adjustQuickQuantity(1)"
                class="counter-step"
                aria-label="Increase quantity"
              >
                <Plus :size="14" />
              </button>
            </div>

            <div class="fidelity-toggle">
              <input
                type="checkbox"
                id="fidelity-free"
                v-model="isFreeSale"
                class="custom-accent-checkbox"
              />

              <Gift :size="14" class="fidelity-icon" />

              <label for="fidelity-free" class="fidelity-label">
                {{ t('pos.fidelityFree') }}
              </label>
            </div>
          </div>

          <button
            @click="addItemToBasket"
            class="primary-action-btn"
            :disabled="!selectedProductId || (!withoutGlass && !selectedBottleId)"
          >
            {{ t('pos.stageConfig') }}
          </button>
        </div>
      </section>

      <!-- RIGHT COLUMN: BASKET -->
      <section class="right-basket-column">
        <div class="basket-card-inner">
          <div class="basket-header">
            <h3 class="card-section-label">{{ t('pos.basketTitle') }}</h3>

            <span class="basket-badge" v-if="cart.length">
              {{ t('pos.linesActive', { count: cart.length }) }}
            </span>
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
                  <td colspan="6" class="empty-state-cell">
                    {{ t('pos.emptyBasket') }}
                  </td>
                </tr>

                <tr v-for="(item, index) in cart" :key="index" class="basket-row">
                  <td class="formula-cell">
                    <Droplets :size="14" class="basket-product-icon" />
                    {{ item.name }}

                    <span v-if="item.isFree" class="free-badge">FREE</span>

                    <span v-if="item.withoutGlass" class="free-badge no-glass-badge">
                      NO GLASS
                    </span>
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
                    <button
                      @click="removeCartItem(index)"
                      class="void-action-btn"
                      :aria-label="`Remove ${item.name}`"
                      title="Remove item"
                    >
                      <Trash2 :size="15" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- TOTAL -->
          <div class="totals-dashboard-container" :class="{ 'totals-active': cart.length > 0 }">
            <span class="totals-label">{{ t('pos.aggregate') }}</span>

            <span class="totals-value"> {{ cartTotalValuation.toLocaleString() }} DA </span>
          </div>

          <!-- CHECKOUT -->
          <div class="checkout-footer-block">
            <button
              @click="checkout"
              class="checkout-grand-btn"
              :disabled="cart.length === 0 || isCheckingOut"
            >
              <LoaderCircle v-if="isCheckingOut" :size="15" class="checkout-spinner" />

              <CreditCard v-else :size="15" />

              {{ isCheckingOut ? 'Processing...' : t('pos.checkout') }}
            </button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* Page Layout Framework */

/* =========================================================
   POS — PREMIUM RETAIL INTERFACE
   Styling and responsive layout only.
========================================================= */

:root {
  color-scheme: dark;
}

.pos-container {
  --bg: #101513;
  --surface: #171e1b;
  --surface-raised: #1c2521;
  --surface-hover: #222e28;
  --border: #2b3931;
  --border-soft: #243129;
  --text: #edf5ef;
  --muted: #91a197;
  --subtle: #64766b;
  --primary: #34d399;
  --primary-dark: #059669;
  --primary-soft: rgba(52, 211, 153, .12);
  --warning: #fbbf24;
  --danger: #fb7185;

  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 24px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg);
  color: var(--text);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

/* =========================================================
   HEADER
========================================================= */

.pos-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 20px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--border);
}

.pos-main-title {
  margin: 0;
  font-size: 25px;
  line-height: 1.3;
  font-weight: 800;
  letter-spacing: -.7px;
  color: var(--text);
}

.pos-subtitle {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
}

.shortcut-legend {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}

.legend-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--surface);
  color: var(--muted);
  font-size: 10px;
  white-space: nowrap;
}

.legend-badge kbd {
  padding: 3px 5px;
  border: 1px solid #39473e;
  border-radius: 4px;
  background: var(--surface-raised);
  color: var(--text);
  font-family: monospace;
  font-size: 10px;
}

/* =========================================================
   MAIN LAYOUT
========================================================= */

.pos-layout-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(340px, .9fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 20px;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.left-selection-column {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 3px;
}

.right-basket-column {
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
}

/* Scrollbars */

.left-selection-column,
.scrollable-grid-area,
.scrollable-table-container,
.dropdown-list-items {
  scrollbar-width: thin;
  scrollbar-color: #43564a transparent;
}

.left-selection-column::-webkit-scrollbar,
.scrollable-grid-area::-webkit-scrollbar,
.scrollable-table-container::-webkit-scrollbar {
  width: 5px;
}

.left-selection-column::-webkit-scrollbar-thumb,
.scrollable-grid-area::-webkit-scrollbar-thumb,
.scrollable-table-container::-webkit-scrollbar-thumb {
  background: #43564a;
  border-radius: 10px;
}

/* =========================================================
   CARDS
========================================================= */

.control-card,
.basket-card-inner {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 13px;
  box-sizing: border-box;
}

.control-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  padding: 18px;
  overflow: visible;
}

.flex-grow-section {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
}

.control-card.flex-grow-section {
  overflow: hidden;
}

.sale-mode-selector {
  position: sticky;
  top: 0;
  z-index: 2;
  order: -1;
  flex: 0 0 auto;
}

.oil-selection-card,
.bottle-selection-card {
  flex: 0 0 600px;
  height: 600px;
}

.card-header-actions {
  display: flex;
  flex-direction: column;
  gap: 13px;
  flex-shrink: 0;
  margin-bottom: 16px;
}

.title-with-badge {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.card-section-label {
  margin: 0;
  color: var(--text);
  font-size: 13px;
  font-weight: 750;
  letter-spacing: .025em;
}

/* Selected item indicators */

.selected-green-pill,
.selected-blue-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 5px 9px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selected-green-pill {
  color: var(--primary);
  background: var(--primary-soft);
  border: 1px solid rgba(52, 211, 153, .2);
}

.selected-blue-pill {
  color: #93c5fd;
  background: rgba(59, 130, 246, .12);
  border: 1px solid rgba(59, 130, 246, .2);
}

/* =========================================================
   FILTERS
========================================================= */

.filter-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.filter-strip-double-row {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.filter-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 31px;
  padding: 6px 11px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-raised);
  color: var(--muted);
  font-size: 10px;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  transition: background .18s ease, border-color .18s ease, color .18s ease;
}

.filter-btn:hover {
  background: var(--surface-hover);
  border-color: #52645a;
  color: var(--text);
}

.filter-btn.active {
  background: var(--primary-soft);
  border-color: rgba(52, 211, 153, .55);
  color: var(--primary);
}

.vertical-divider {
  width: 1px;
  height: 20px;
  margin: 0 3px;
  background: var(--border);
  flex-shrink: 0;
}

/* =========================================================
   CATEGORY DROPDOWN
========================================================= */

.relative-dropdown {
  position: relative;
  z-index: 20;
}

.custom-dropdown-select {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 125px;
  min-height: 31px;
  padding: 6px 11px;
  box-sizing: border-box;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-raised);
  color: var(--text);
  font-size: 10px;
  font-weight: 650;
  cursor: pointer;
  user-select: none;
  transition: border-color .18s ease;
}

.custom-dropdown-select:hover {
  border-color: var(--primary);
}

.dropdown-caret {
  display: flex;
  align-items: center;
  color: var(--muted);
  flex-shrink: 0;
  transition: transform .2s ease;
}

.dropdown-caret.rotated {
  transform: rotate(180deg);
}

.dropdown-menu {
  position: absolute;
  top: calc(100% + 7px);
  left: 0;
  z-index: 100;
  width: 220px;
  max-width: min(220px, 80vw);
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: #1b241f;
  box-shadow: 0 14px 35px rgba(0, 0, 0, .4);
}

.dropdown-search-box {
  position: relative;
  padding: 10px;
  border-bottom: 1px solid var(--border);
}

.search-icon {
  position: absolute;
  top: 50%;
  left: 20px;
  transform: translateY(-50%);
  color: var(--muted);
  pointer-events: none;
}

.dropdown-search-input {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 9px 8px 30px;
  outline: none;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--text);
  font-size: 11px;
}

.dropdown-search-input:focus {
  border-color: var(--primary);
}

.dropdown-list-items {
  max-height: 210px;
  margin: 0;
  padding: 5px;
  overflow-y: auto;
  list-style: none;
}

.dropdown-option {
  padding: 9px 10px;
  border-radius: 5px;
  color: var(--muted);
  font-size: 11px;
  cursor: pointer;
  transition: background .15s ease;
}

.dropdown-option:hover {
  background: var(--surface-hover);
  color: var(--text);
}

.dropdown-option.active-option {
  background: var(--primary-soft);
  color: var(--primary) !important;
  font-weight: 700;
}

.dropdown-no-results {
  padding: 14px 8px;
  color: var(--muted);
  text-align: center;
  font-size: 11px;
}

/* =========================================================
   SEARCH INPUTS
========================================================= */

.search-input-wrapper {
  position: relative;
  width: 100%;
  min-width: 0;
}

.search-field {
  width: 100%;
  min-height: 38px;
  box-sizing: border-box;
  padding: 9px 12px;
  outline: none;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--bg);
  color: var(--text);
  font-family: inherit;
  font-size: 12px;
  transition: border-color .18s ease, box-shadow .18s ease;
}

.search-field::placeholder {
  color: var(--subtle);
}

.search-field:focus {
  border-color: var(--primary-dark);
  box-shadow: 0 0 0 3px rgba(52, 211, 153, .09);
}

.search-input-icon {
  position: absolute;
  top: 50%;
  left: 12px;
  transform: translateY(-50%);
  color: var(--muted);
  pointer-events: none;
}

.search-field.search-with-icon {
  padding-left: 37px;
}

/* =========================================================
   PRODUCT GRID
========================================================= */

.scrollable-grid-area {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  padding-right: 4px;
  overflow-y: auto;
  overflow-x: hidden;
}

.items-square-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(135px, 1fr));
  align-content: start;
  gap: 12px;
  min-width: 0;
  padding: 2px 2px 5px;
}

/* =========================================================
   PRODUCT CARDS
========================================================= */

.compact-item-card {
  position: relative;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-raised);
  cursor: pointer;
  transition: transform .18s ease, border-color .18s ease, background .18s ease, box-shadow .18s ease;
}

.compact-item-card:hover {
  transform: translateY(-2px);
  border-color: #536b5c;
  background: #222d26;
  box-shadow: 0 7px 18px rgba(0, 0, 0, .15);
}

.compact-item-card.active-outline-emerald {
  border-color: var(--primary);
  background: rgba(52, 211, 153, .07);
  box-shadow: 0 0 0 1px rgba(52, 211, 153, .15);
}

.compact-item-card.low-stock-border {
  border-color: rgba(251, 191, 36, .45);
}

.square-card-inner {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 11px;
}

.oil-card-compact .square-card-inner {
  padding: 11px;
}

.compact-img {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 88px;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, .035);
  border-radius: 7px;
  background: #222c26;
}

.compact-img img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform .25s ease;
}

.compact-item-card:hover .compact-img img {
  transform: scale(1.04);
}

.check-indicator {
  position: absolute;
  top: 7px;
  right: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: 2px solid var(--surface-raised);
  border-radius: 50%;
  background: var(--primary);
  color: #062b1d;
  box-shadow: 0 2px 6px rgba(0, 0, 0, .25);
}

.fallback-emoji {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #83978a;
}

/* Product information */

.card-text-details {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.square-title {
  margin: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 12px;
  line-height: 1.4;
  font-weight: 750;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.badges-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
}

.mini-category-badge {
  max-width: 75px;
  padding: 3px 5px;
  overflow: hidden;
  border: 1px solid;
  border-radius: 4px;
  font-size: 8px;
  font-weight: 750;
  letter-spacing: .035em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.square-split-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 10px;
}

.left-meta {
  color: var(--muted);
}

.left-meta.warning-text {
  color: var(--warning);
  font-weight: 750;
}

.right-meta-badge {
  padding: 3px 5px;
  border-radius: 4px;
  background: #2a3830;
  color: #a7bdb0;
  font-family: monospace;
  font-size: 9px;
  font-weight: 700;
}

.highlight-price {
  color: var(--warning);
  font-size: 11px;
  font-weight: 800;
}

.extraction-subrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 7px;
  border-top: 1px solid var(--border-soft);
  font-size: 9px;
}

.extract-label {
  color: var(--muted);
}

.extract-val {
  color: #93c5fd;
  font-family: monospace;
  font-weight: 750;
}

/* =========================================================
   SALE MODE
========================================================= */

.sale-mode-label {
  padding-right: 15px;
  border-right: 1px solid var(--border);
  color: var(--muted);
  font-size: 11px;
  font-weight: 750;
  white-space: nowrap;
}

.sale-mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
}

.sale-mode-btn.active {
  background: var(--primary-soft);
  border-color: rgba(52, 211, 153, .55);
  color: var(--primary);
}

/* =========================================================
   MANUAL POUR
========================================================= */

.without-glass-config-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-bottom: 12px;
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-raised);
}

.without-glass-config-panel.override-accent {
  border-left: 3px solid #60a5fa;
}

.config-helper-desc {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.6;
}

.config-inputs-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.config-input-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.config-input-label {
  color: var(--muted);
  font-size: 10px;
  font-weight: 750;
  letter-spacing: .045em;
  text-transform: uppercase;
}

/* =========================================================
   ACTION FOOTER
========================================================= */

.action-dock-strip {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 13px 16px;
  border: 1px solid var(--border);
  border-radius: 11px;
  background: var(--surface);
}

.action-controls-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 13px;
  min-width: 0;
}

.multiplier-label {
  color: var(--muted);
  font-size: 10px;
  font-weight: 750;
}

.qty-counter-module {
  display: flex;
  align-items: center;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--bg);
}

.counter-step {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 31px;
  height: 32px;
  border: 0;
  background: transparent;
  color: var(--text);
  cursor: pointer;
  transition: background .15s ease;
}

.counter-step:hover:not(:disabled) {
  background: var(--surface-hover);
  color: var(--primary);
}

.counter-step:disabled {
  opacity: .3;
  cursor: not-allowed;
}

.qty-display-input {
  width: 40px;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--text);
  font-size: 12px;
  font-weight: 750;
  text-align: center;
}

.fidelity-toggle {
  display: flex;
  align-items: center;
  gap: 7px;
}

.custom-accent-checkbox {
  width: 14px;
  height: 14px;
  accent-color: var(--primary);
  cursor: pointer;
}

.fidelity-icon {
  color: var(--warning);
}

.fidelity-label {
  color: var(--text);
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
  user-select: none;
}

.primary-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  padding: 9px 17px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: var(--primary);
  color: #062b1d;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  transition: background .18s ease, transform .18s ease;
}

.primary-action-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #6ee7b7;
}

.primary-action-btn:disabled {
  opacity: .35;
  cursor: not-allowed;
}

/* =========================================================
   BASKET PANEL
========================================================= */

.basket-card-inner {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 19px;
  overflow: hidden;
}

.basket-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
  margin-bottom: 17px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.basket-header .card-section-label {
  font-size: 14px;
}

.basket-badge {
  padding: 5px 9px;
  border: 1px solid rgba(52, 211, 153, .2);
  border-radius: 6px;
  background: var(--primary-soft);
  color: var(--primary);
  font-family: monospace;
  font-size: 10px;
  font-weight: 750;
}

.scrollable-table-container {
  flex: 1 1 0;
  min-height: 0;
  overflow: auto;
  padding-right: 3px;
}

.basket-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.basket-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 10px 6px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
  color: var(--muted);
  font-size: 9px;
  font-weight: 750;
  letter-spacing: .045em;
  text-align: left;
  text-transform: uppercase;
  white-space: nowrap;
}

.basket-table th.align-right,
.basket-table td.align-right {
  text-align: right;
}

.basket-table th.align-center,
.basket-table td.align-center {
  text-align: center;
}

.basket-table td {
  padding: 12px 6px;
  border-bottom: 1px solid var(--border-soft);
  vertical-align: middle;
}

.basket-row {
  transition: background .15s ease;
}

.basket-row:hover {
  background: var(--surface-raised);
}

.formula-cell {
  max-width: 150px;
  color: var(--text);
  font-weight: 700;
  overflow-wrap: anywhere;
}

.basket-product-icon {
  display: inline-block;
  margin-right: 4px;
  color: var(--primary);
  vertical-align: middle;
}

.capacity-cell,
.price-cell {
  color: var(--muted);
  font-family: monospace;
  white-space: nowrap;
}

.qty-cell {
  color: var(--primary);
  font-family: monospace;
  font-weight: 750;
}

.total-cell {
  color: var(--text);
  font-family: monospace;
  font-weight: 750;
  white-space: nowrap;
}

.free-badge {
  display: inline-block;
  margin-left: 4px;
  padding: 2px 5px;
  border-radius: 4px;
  background: rgba(251, 113, 133, .13);
  color: var(--danger);
  font-size: 8px;
  font-weight: 800;
  white-space: nowrap;
}

.no-glass-badge {
  background: rgba(251, 191, 36, .12);
  color: var(--warning);
}

.void-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 29px;
  height: 29px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition: all .15s ease;
}

.void-action-btn:hover {
  border-color: rgba(251, 113, 133, .2);
  background: rgba(251, 113, 133, .1);
  color: var(--danger);
}

.empty-state-cell {
  padding: 55px 10px !important;
  color: var(--muted);
  font-size: 12px;
  text-align: center;
}

/* =========================================================
   TOTAL AND CHECKOUT
========================================================= */

.totals-dashboard-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
  margin-top: 15px;
  padding: 17px;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--surface-raised);
  transition: border-color .2s ease;
}

.totals-dashboard-container.totals-active {
  border-color: rgba(52, 211, 153, .5);
  background: rgba(52, 211, 153, .055);
}

.totals-label {
  color: var(--muted);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .05em;
  text-transform: uppercase;
}

.totals-value {
  color: var(--primary);
  font-family: monospace;
  font-size: 21px;
  font-weight: 850;
  white-space: nowrap;
}

.checkout-footer-block {
  flex-shrink: 0;
  margin-top: 12px;
}

.checkout-grand-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  width: 100%;
  min-height: 45px;
  padding: 12px;
  border: 0;
  border-radius: 8px;
  background: var(--primary);
  color: #062b1d;
  font-size: 12px;
  font-weight: 850;
  cursor: pointer;
  transition: background .18s ease, transform .18s ease, opacity .18s ease;
}

.checkout-grand-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #6ee7b7;
}

.checkout-grand-btn:disabled {
  opacity: .35;
  cursor: not-allowed;
}

.checkout-spinner {
  animation: checkout-spin 1s linear infinite;
}

@keyframes checkout-spin {
  to {
    transform: rotate(360deg);
  }
}

/* =========================================================
   NOTIFICATIONS
========================================================= */

.toast-notification {
  position: fixed;
  right: 25px;
  bottom: 25px;
  z-index: 2000;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(400px, calc(100vw - 32px));
  padding: 13px 17px;
  border: 1px solid #247b58;
  border-radius: 9px;
  background: #153b2b;
  color: #bbf7d0;
  font-size: 12px;
  font-weight: 650;
  box-shadow: 0 12px 35px rgba(0, 0, 0, .35);
}

.toast-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #168451;
  color: white;
}

/* =========================================================
   TRANSITIONS
========================================================= */

.fade-enter-active,
.fade-leave-active {
  transition: opacity .25s ease, transform .25s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.dropdown-fade-enter-active,
.dropdown-fade-leave-active {
  transition: opacity .15s ease, transform .15s ease;
}

.dropdown-fade-enter-from,
.dropdown-fade-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}

/* =========================================================
   RESPONSIVE — LARGE DESKTOP
========================================================= */

@media (min-width: 1440px) {
  .pos-container {
    padding: 28px;
  }

  .pos-layout-grid {
    grid-template-columns: minmax(0, 1.55fr) minmax(380px, .9fr);
    gap: 22px;
  }

  .items-square-grid {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 14px;
  }

  .compact-img {
    height: 100px;
  }

  .control-card,
  .basket-card-inner {
    padding: 20px;
  }
}

/* =========================================================
   RESPONSIVE — TABLET / MEDIUM SCREENS
========================================================= */

@media (max-width: 1100px) {
  .pos-container {
    height: auto;
    min-height: 100%;
    overflow: visible;
    padding: 20px;
  }

  .pos-layout-grid {
    display: flex;
    flex-direction: column;
    flex: none;
    min-height: 0;
    overflow: visible;
  }

  .left-selection-column {
    min-height: 0;
    overflow: visible;
  }

  .sale-mode-selector {
    position: static;
  }

  .control-card.flex-grow-section {
    flex: none;
    min-height: 320px;
  }

  .oil-selection-card,
  .bottle-selection-card {
    height: auto;
  }

  .control-card.flex-grow-section > .flex-grow-section {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .scrollable-grid-area {
    flex: none;
    min-height: 190px;
    max-height: 420px;
  }

  .right-basket-column {
    height: 480px;
    min-height: 380px;
  }

  .basket-card-inner {
    height: 100%;
  }
}

/* =========================================================
   RESPONSIVE — SMALL TABLET
========================================================= */

@media (max-width: 768px) {
  .pos-container {
    padding: 16px;
  }

  .pos-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 14px;
  }

  .shortcut-legend {
    justify-content: flex-start;
  }

  .pos-main-title {
    font-size: 22px;
  }

  .control-card {
    padding: 15px;
  }

  .items-square-grid {
    grid-template-columns: repeat(auto-fill, minmax(125px, 1fr));
    gap: 10px;
  }

  .compact-img {
    height: 82px;
  }

  .action-dock-strip {
    align-items: stretch;
    flex-direction: column;
  }

  .action-controls-left {
    justify-content: space-between;
  }

  .primary-action-btn {
    width: 100%;
  }

  .right-basket-column {
    height: 440px;
  }
}

/* =========================================================
   RESPONSIVE — MOBILE
========================================================= */

@media (max-width: 520px) {
  .pos-container {
    padding: 12px;
  }

  .pos-header {
    padding-bottom: 15px;
    margin-bottom: 15px;
  }

  .pos-main-title {
    font-size: 20px;
  }

  .shortcut-legend {
    gap: 6px;
  }

  .legend-badge {
    padding: 6px 7px;
    font-size: 9px;
  }

  .legend-badge kbd {
    font-size: 9px;
  }

  .control-card,
  .basket-card-inner {
    padding: 13px;
    border-radius: 10px;
  }

  .card-header-actions {
    gap: 11px;
  }

  .title-with-badge {
    align-items: flex-start;
    flex-direction: column;
    gap: 7px;
  }

  .filter-strip {
    gap: 5px;
  }

  .filter-btn {
    min-height: 30px;
    padding: 6px 9px;
    font-size: 9px;
  }

  .vertical-divider {
    display: none;
  }

  .items-square-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 9px;
  }

  .compact-img {
    height: 85px;
  }

  .square-card-inner {
    padding: 9px;
  }

  .square-title {
    font-size: 11px;
  }

  .sale-mode-label {
    padding-right: 0;
    border-right: 0;
  }

  .control-card.flex-grow-section {
    min-height: 290px;
  }

  .config-inputs-row {
    grid-template-columns: 1fr;
  }

  .action-controls-left {
    display: flex;
    justify-content: flex-start;
    gap: 10px;
  }

  .action-dock-strip {
    padding: 12px;
  }

  .multiplier-label {
    width: 100%;
  }

  .right-basket-column {
    height: 400px;
    min-height: 350px;
  }

  .basket-card-inner {
    padding: 12px;
  }

  .basket-table {
    min-width: 440px;
  }

  .totals-value {
    font-size: 18px;
  }

  .toast-notification {
    right: 12px;
    bottom: 12px;
  }
}

/* =========================================================
   ACCESSIBILITY & FOCUS
========================================================= */

button:focus-visible,
input:focus-visible,
.custom-dropdown-select:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
  }
}
</style>
