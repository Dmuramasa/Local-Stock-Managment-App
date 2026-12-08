<script setup>
import { ref, onMounted, onActivated, computed, watch, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { Droplet, Info, Search } from 'lucide-vue-next'
import ProductForm from './ProductForm.vue'

const { t } = useI18n()

const productsList = ref([])
const categories = ref([]) // To feed the category-specific filter list
const alertInfo = ref('')

const showForm = ref(false)
const selectedProduct = ref(null)
const isEditMode = ref(false)

// Filter & Search States
const searchQuery = ref('')
const selectedTierFilter = ref('all') // 'all', '1', '2', '3'
const selectedCategoryFilter = ref('all') // 'all' | categoryId string

// Searchable category dropdown state
const showCategoryDropdown = ref(false)
const categorySearchQuery = ref('')
const categoryDropdownRef = ref(null)
const categorySearchInputRef = ref(null)

// Pagination state
const currentPage = ref(1)
const itemsPerPage = ref(10) // Quantities shown per active page snapshot

// Specs modal state
const showDetailsModal = ref(false)
const detailsItem = ref(null)

const reloadData = async () => {
  try {
    console.log('Attempting to fetch products from IPC...')
    const prodRes = await window.api.getProducts()
    console.log('Raw IPC Response:', prodRes)

    if (prodRes?.success) {
      productsList.value = prodRes.data
    } else {
      console.error('Backend returned an error:', prodRes?.error)
      alert('Backend Error: ' + (prodRes?.error || 'Unknown error'))
    }

    // Fetch categories for the filter list dropdown
    const catRes = await window.api.getCategories?.()
    if (catRes?.success) {
      categories.value = catRes.data
    }
  } catch (err) {
    console.error('IPC Call crashed entirely:', err)
    alert('IPC Crash: ' + err.message)
  }
}

// Filter the categories based on the category search input box
const filteredCategoriesList = computed(() => {
  if (!categorySearchQuery.value) return categories.value
  return categories.value.filter((cat) =>
    cat.name.toLowerCase().includes(categorySearchQuery.value.toLowerCase())
  )
})

// Label helper for currently active category selection
const selectedCategoryLabel = computed(() => {
  if (selectedCategoryFilter.value === 'all') {
    return t('pos.allCats')
  }
  const matched = categories.value.find((cat) => String(cat.id) === selectedCategoryFilter.value)
  return matched ? matched.name : t('pos.allCats')
})

const toggleCategoryDropdown = () => {
  showCategoryDropdown.value = !showCategoryDropdown.value
  if (showCategoryDropdown.value) {
    categorySearchQuery.value = '' // Reset search when opening
    nextTick(() => {
      categorySearchInputRef.value?.focus()
    })
  }
}

const selectCategoryOption = (val) => {
  selectedCategoryFilter.value = val
  showCategoryDropdown.value = false
}

// Close custom dropdown when clicking outside
const handleOutsideClick = (e) => {
  if (categoryDropdownRef.value && !categoryDropdownRef.value.contains(e.target)) {
    showCategoryDropdown.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', handleOutsideClick)
})

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick)
})

// 1. Updated Master Filtering Pipeline Array
const filteredProducts = computed(() => {
  return productsList.value.filter((p) => {
    // Check if search query matches name OR any of the assigned categories
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      (p.categories &&
        p.categories.some((cat) =>
          cat.name.toLowerCase().includes(searchQuery.value.toLowerCase())
        ))

    // Tier check matches
    const matchesTier =
      selectedTierFilter.value === 'all' || p.priceMultiplier === Number(selectedTierFilter.value)

    // Category dropdown check matches
    const matchesCategory =
      selectedCategoryFilter.value === 'all' ||
      (p.categories && p.categories.some((cat) => String(cat.id) === selectedCategoryFilter.value))

    return matchesSearch && matchesTier && matchesCategory
  })
})

// 2. Pagination Math Engine
const totalPages = computed(() => {
  return Math.ceil(filteredProducts.value.length / itemsPerPage.value) || 1
})

// 3. Chunk Slicing Scriptor Pipeline
const paginatedProducts = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value
  const end = start + itemsPerPage.value
  return filteredProducts.value.slice(start, end)
})

// Reset pointer to page 1 whenever search queries or filters change
watch([searchQuery, selectedTierFilter, selectedCategoryFilter], () => {
  currentPage.value = 1
})

const changePage = (page) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
  }
}

const openDetails = (product, event) => {
  event.stopPropagation() // Prevent triggering any row edits/actions accidentally
  detailsItem.value = product
  showDetailsModal.value = true
}

const handleOpenCreate = () => {
  isEditMode.value = false
  selectedProduct.value = {
    name: '',
    costPerMl: '',
    priceMultiplier: 1,
    stockMl: '',
    categories: [] // Matches your many-to-many relationship
  }
  showForm.value = true
}

const handleOpenEdit = (product) => {
  isEditMode.value = true
  selectedProduct.value = product
  showForm.value = true
}

const handleFormSaved = (msg) => {
  showForm.value = false
  triggerToast(msg)
  reloadData()
}

const handleDelete = async (id, name) => {
  if (confirm(t('oils.deleteConfirm', { name }))) {
    const res = await window.api.deleteProduct?.(id)
    if (res?.success) {
      triggerToast(t('oils.deleteSuccess'))
      reloadData()
    }
  }
}

const triggerToast = (msg) => {
  alertInfo.value = msg
  setTimeout(() => {
    alertInfo.value = ''
  }, 3000)
}

onActivated(() => {
  reloadData()
})
</script>

<template>
  <div class="catalog-container">
    <header class="catalog-header">
      <div>
        <h1 class="header-title">
          <Droplet :size="22" class="title-icon" aria-hidden="true" />
          {{ t('oils.pageTitle') }}
        </h1>
        <p class="header-subtitle">{{ t('oils.pageSubtitle') }}</p>
      </div>
      <button type="button" class="btn btn-action-add" @click="handleOpenCreate">
        {{ t('oils.addNew') }}
      </button>
    </header>

    <transition name="fade">
      <div v-if="alertInfo" class="toast-alert">
        <span class="alert-icon">✓</span> {{ alertInfo }}
      </div>
    </transition>

    <div class="catalog-workspace">
      <div class="toolbar-card">
        <div class="search-box">
          <Search :size="16" class="search-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="text"
            class="form-control-search"
            :placeholder="t('oils.searchPlaceholder')"
            :aria-label="t('oils.searchPlaceholder')"
          />
        </div>

        <div class="filter-controls-group">
          <div class="filter-box custom-select-container" ref="categoryDropdownRef">
            <label>{{ t('pos.allCats') }}</label>
            <div class="custom-select-trigger" @click="toggleCategoryDropdown">
              <span>{{ selectedCategoryLabel }}</span>
              <span class="chevron-arrow" :class="{ rotated: showCategoryDropdown }">▼</span>
            </div>

            <transition name="dropdown-fade">
              <div v-if="showCategoryDropdown" class="custom-dropdown-panel">
                <div class="dropdown-search-wrapper">
                  <Search :size="15" class="panel-search-icon" aria-hidden="true" />
                  <input
                    ref="categorySearchInputRef"
                    v-model="categorySearchQuery"
                    type="text"
                    placeholder="Search category..."
                    class="dropdown-search-input"
                    aria-label="Search category"
                    @click.stopPropagation
                  />
                </div>
                <ul class="dropdown-options-list">
                  <li
                    class="dropdown-option"
                    :class="{ 'is-active': selectedCategoryFilter === 'all' }"
                    @click="selectCategoryOption('all')"
                  >
                    {{ t('pos.allCats') }}
                  </li>
                  <li
                    v-for="cat in filteredCategoriesList"
                    :key="cat.id"
                    class="dropdown-option"
                    :class="{ 'is-active': selectedCategoryFilter === String(cat.id) }"
                    @click="selectCategoryOption(String(cat.id))"
                  >
                    {{ cat.name }}
                  </li>
                  <li v-if="filteredCategoriesList.length === 0" class="dropdown-empty-state">
                    No matching categories
                  </li>
                </ul>
              </div>
            </transition>
          </div>

          <div class="filter-box">
            <label for="filter-tier">{{ t('oils.tierLabel') }}</label>
            <select id="filter-tier" v-model="selectedTierFilter" class="form-select-filter">
              <option value="all">{{ t('oils.allTiers') }}</option>
              <option value="1">{{ t('oils.tier1') }}</option>
              <option value="2">{{ t('oils.tier2') }}</option>
              <option value="3">{{ t('oils.tier3') }}</option>
            </select>
          </div>
        </div>
      </div>

      <section class="table-card">
        <h3 class="card-title">{{ t('oils.tableTitle') }}</h3>
        <div class="table-scroll-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ t('oils.scent') }}</th>
                <th>{{ t('oils.cost') }}</th>
                <th>{{ t('oils.tier') }}</th>
                <th>{{ t('oils.volume') }}</th>
                <th class="text-right">{{ t('oils.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="paginatedProducts.length === 0">
                <td colspan="5" class="empty-table-state">
                  {{ productsList.length === 0 ? t('oils.empty') : t('oils.noMatch') }}
                </td>
              </tr>
              <tr v-for="p in paginatedProducts" :key="p.id" class="table-row">
                <td class="font-bold text-highlight">
                  <div class="cell-flex-align">
                    <Droplet :size="15" class="product-drop-icon" aria-hidden="true" />
                    <span>{{ p.name }}</span>
                  </div>
                </td>
                <td>{{ p.costPerMl }} DA</td>
                <td>
                  <span class="multiplier-badge">×{{ p.priceMultiplier }}</span>
                </td>
                <td class="font-mono font-bold">
                  <span>{{ p.stockMl ? p.stockMl.toFixed(1) : '0.0' }} ml</span>

                  <!-- Low Stock Alert Label -->
                  <span v-if="(p.stockMl || 0) < 30" class="low-stock-chip">
                    {{ t('oils.lowStockAlert', 'Low') }}
                  </span>
                </td>
                <td class="text-right actions-column">
                  <button
                    type="button"
                    class="btn-info-inline"
                    @click="openDetails(p, $event)"
                    :aria-label="t('oils.details')"
                    :title="t('oils.details')"
                  >
                    <Info :size="16" aria-hidden="true" />
                  </button>
                  <button type="button" class="action-btn edit" @click="handleOpenEdit(p)">
                    {{ t('common.edit') }}
                  </button>
                  <button
                    type="button"
                    class="action-btn delete"
                    @click="handleDelete(p.id, p.name)"
                  >
                    {{ t('common.delete') }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-footer">
          <span class="pagination-info">
            {{ t('dashboard.showing') }} <b>{{ (currentPage - 1) * itemsPerPage + 1 }}</b>
            {{ t('dashboard.to') }}
            <b>{{ Math.min(currentPage * itemsPerPage, filteredProducts.length) }}</b>
            {{ t('dashboard.of') }} <b>{{ filteredProducts.length }}</b>
            {{ t('dashboard.products').toLowerCase() }}
          </span>

          <div class="pagination-buttons">
            <button
              class="btn-page"
              :disabled="currentPage === 1"
              @click="changePage(currentPage - 1)"
            >
              {{ t('dashboard.previous') }}
            </button>

            <span class="page-indicator">Page {{ currentPage }} of {{ totalPages }}</span>

            <button
              class="btn-page"
              :disabled="currentPage === totalPages"
              @click="changePage(currentPage + 1)"
            >
              {{ t('dashboard.next') }}
            </button>
          </div>
        </div>
      </section>
    </div>

    <transition name="popup-fade">
      <div
        v-if="showDetailsModal && detailsItem"
        class="details-modal-overlay"
        @click="showDetailsModal = false"
      >
        <div class="details-modal-card" @click.stopPropagation>
          <header class="details-modal-header">
            <h3 class="modal-card-title">{{ t('oils.FormulaSpecifications') }}</h3>
            <button type="button" class="close-modal-x" @click="showDetailsModal = false">✕</button>
          </header>

          <div class="details-modal-body">
            <div class="details-content-grid">
              <div class="details-field">
                <span class="field-label">{{ t('oils.formulaName') }}</span>
                <span class="field-value highlight-text">{{ detailsItem.name }}</span>
              </div>

              <div class="details-field">
                <span class="field-label">{{ t('oils.curentStockVolume') }}</span>
                <span
                  class="field-value font-mono"
                  :class="(detailsItem.stockMl || 0) < 30 ? 'warn-red' : 'text-success'"
                >
                  {{ detailsItem.stockMl ? detailsItem.stockMl.toFixed(1) : '0.0' }} ml
                </span>
              </div>

              <div class="details-field">
                <span class="field-label">{{ t('oils.baseCost') }}</span>
                <span class="field-value highlight-text font-mono"
                  >{{ detailsItem.costPerMl || '0' }} DA</span
                >
              </div>

              <div class="details-field">
                <span class="field-label">{{ t('oils.tierMultiplier') }}</span>
                <span class="field-value">
                  <span class="multiplier-badge">×{{ detailsItem.priceMultiplier }}</span>
                </span>
              </div>

              <div class="details-field span-full-width">
                <span class="field-label">{{ t('oils.categories') }}</span>
                <div class="details-category-tags">
                  <span
                    v-if="!detailsItem.categories || detailsItem.categories.length === 0"
                    class="empty-cats-text"
                  >
                    No categories assigned to this formula
                  </span>
                  <span
                    v-for="cat in detailsItem.categories"
                    :key="cat.id"
                    class="pos-category-tag"
                    :style="{
                      color: cat.color,
                      borderColor: cat.color + '40',
                      backgroundColor: cat.color + '15'
                    }"
                  >
                    {{ cat.name }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <transition name="popup-fade">
      <ProductForm
        v-if="showForm"
        :product-data="selectedProduct"
        :is-editing="isEditMode"
        @saved="handleFormSaved"
        @cancel="showForm = false"
      />
    </transition>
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
  --color-accent: #10b981;
  --color-danger: #f43f5e;
  --color-danger-dim: rgba(244, 63, 94, 0.1);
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
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.6rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0;
}
.title-icon,
.product-drop-icon {
  flex-shrink: 0;
  color: var(--color-accent);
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

.toolbar-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: 16px 20px;
  display: flex;
  gap: 24px;
  align-items: center;
  justify-content: space-between;
}
.search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  position: relative;
}
.search-icon {
  color: var(--text-muted);
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
}
.form-control-search {
  width: 100%;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 10px 12px 10px 36px;
  font-size: 0.85rem;
  color: var(--text-primary);
  outline: none;
}
.filter-controls-group {
  display: flex;
  gap: 16px;
  align-items: center;
}
.filter-box {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.filter-box label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-muted);
}
.form-select-filter {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 9px 24px 9px 12px;
  font-size: 0.85rem;
  color: #ffffff;
  outline: none;
  cursor: pointer;
}

/* Custom Searchable Select Styling */
.custom-select-container {
  position: relative;
}
.custom-select-trigger {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 9px 16px;
  font-size: 0.85rem;
  color: #ffffff;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  min-width: 140px;
  user-select: none;
}
.chevron-arrow {
  font-size: 0.65rem;
  color: var(--text-muted);
  transition: transform 0.2s ease;
}
.chevron-arrow.rotated {
  transform: rotate(180deg);
}
.custom-dropdown-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  width: 220px;
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.4);
  z-index: 1000;
  overflow: hidden;
}
.dropdown-search-wrapper {
  padding: 10px;
  border-bottom: 1px solid var(--border-subtle);
  position: relative;
  background-color: var(--bg-card);
}
.panel-search-icon {
  position: absolute;
  left: 18px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
  pointer-events: none;
}
.dropdown-search-input {
  width: 100%;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 6px 10px 6px 28px;
  font-size: 0.8rem;
  color: #ffffff;
  outline: none;
  box-sizing: border-box;
}
.dropdown-options-list {
  max-height: 200px;
  overflow-y: auto;
  margin: 0;
  padding: 4px 0;
  list-style: none;
}
.dropdown-option {
  padding: 8px 14px;
  font-size: 0.85rem;
  color: var(--text-primary);
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.dropdown-option:hover {
  background-color: var(--bg-input);
}
.dropdown-option.is-active {
  background-color: var(--color-accent);
  color: #052e16;
  font-weight: 600;
}
.dropdown-empty-state {
  padding: 12px;
  font-size: 0.8rem;
  color: var(--text-muted);
  text-align: center;
  font-style: italic;
}

/* Animations for panel */
.dropdown-fade-enter-active,
.dropdown-fade-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.dropdown-fade-enter-from,
.dropdown-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.table-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
}
.card-title {
  margin: 0 0 22px 0;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}
.btn-action-add {
  background-color: #222227;
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s;
}
.btn-action-add:hover {
  background-color: var(--border-subtle);
}
.table-scroll-wrapper {
  overflow-x: auto;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
  text-align: left;
}
.data-table th {
  color: var(--text-muted);
  font-size: 0.7rem;
  text-transform: uppercase;
  font-weight: 700;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-subtle);
}
.table-row {
  border-bottom: 1px solid #202025;
}
.table-row td {
  padding: 14px 0;
  vertical-align: middle;
}

/* In-line Info trigger button inside scents column */
.cell-flex-align {
  display: flex;
  align-items: center;
  gap: 8px;
}
.btn-info-inline {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 2px;
  line-height: 1;
  transition: transform 0.1s ease;
}
.btn-info-inline:hover {
  color: var(--color-accent);
  transform: scale(1.15);
}

/* Table dynamic tag list formatting */
.table-categories-list {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  max-width: 260px;
}
.mini-table-cat-badge {
  font-size: 0.65rem;
  font-weight: 700;
  border: 1px solid;
  border-radius: 4px;
  padding: 2px 6px;
  text-transform: uppercase;
}
.empty-cat-subtext {
  color: var(--text-muted);
  font-style: italic;
}

.actions-column {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  align-items: center;
}
.action-btn {
  background: none;
  border: none;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
}
.action-btn.edit {
  color: #60a5fa;
}
.action-btn.edit:hover {
  background-color: rgba(96, 165, 250, 0.1);
}
.action-btn.delete {
  color: var(--color-danger);
}
.action-btn.delete:hover {
  background-color: rgba(244, 63, 94, 0.1);
}

.text-right {
  text-align: right;
}
.text-highlight {
  color: #ffffff;
}
.text-muted {
  color: var(--text-muted);
}
.text-success {
  color: var(--color-accent);
}
.text-danger {
  color: var(--color-danger);
  background-color: var(--color-danger-dim);
  padding: 2px 6px;
  border-radius: 4px;
  display: inline-block;
}
.warn-red {
  color: var(--color-danger);
}
.multiplier-badge {
  font-family: monospace;
  background-color: #27272a;
  color: #fbbf24;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
}
.empty-table-state {
  text-align: center;
  color: var(--text-muted);
  padding: 40px 0 !important;
  font-style: italic;
}

.pagination-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--border-subtle);
  flex-wrap: wrap;
  gap: 12px;
}
.pagination-info {
  font-size: 0.8rem;
  color: var(--text-muted);
}
.pagination-info b {
  color: var(--text-primary);
}
.pagination-buttons {
  display: flex;
  align-items: center;
  gap: 12px;
}
.page-indicator {
  font-size: 0.8rem;
  color: var(--text-muted);
  min-width: 80px;
  text-align: center;
}
.btn-page {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-page:hover:not(:disabled) {
  border-color: var(--color-accent);
  color: var(--color-accent);
}
.btn-page:disabled {
  opacity: 0.4;
  cursor: not-allowed;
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

/* Specsheet Details Modal styling rules */
.details-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(5, 5, 6, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2500;
  backdrop-filter: blur(4px);
}
.details-modal-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  width: 100%;
  max-width: 440px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6);
  overflow: hidden;
  animation: modalScaleUp 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes modalScaleUp {
  from {
    transform: scale(0.95);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}
.details-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 18px;
  border-bottom: 1px solid var(--border-subtle);
  background-color: #1c1c22;
}
.modal-card-title {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-primary);
}
.close-modal-x {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 1rem;
  cursor: pointer;
}
.close-modal-x:hover {
  color: var(--color-danger);
}
.details-modal-body {
  padding: 18px;
}
.details-content-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.span-full-width {
  grid-column: span 2;
}
.details-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.field-label {
  font-size: 0.65rem;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.field-value {
  font-size: 0.85rem;
  font-weight: 600;
}
.highlight-text {
  color: #ffffff;
}
.font-mono {
  font-family: monospace;
}
.details-category-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 4px;
}
.pos-category-tag {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid;
  text-transform: uppercase;
}
.empty-cats-text {
  font-size: 0.75rem;
  font-style: italic;
  color: var(--text-muted);
}

.fade-enter-active,
.fade-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
.popup-fade-enter-active,
.popup-fade-leave-active {
  transition: opacity 0.2s ease;
}
.popup-fade-enter-from,
.popup-fade-leave-to {
  opacity: 0;
}
.low-stock-chip {
  display: inline-block;
  background-color: var(--color-danger-dim);
  border: 1px solid var(--color-danger);
  color: var(--color-danger);
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  padding: 1px 6px;
  border-radius: 4px;
  margin-left: 8px;
  letter-spacing: 0.02em;
  vertical-align: middle;
}
@media (max-width: 640px) {
  .toolbar-card {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .filter-controls-group {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .filter-box {
    justify-content: space-between;
  }
}
</style>
