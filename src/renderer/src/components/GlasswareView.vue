<script setup>
import { ref, onActivated, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Search, Wine } from 'lucide-vue-next'
import GlasswareForm from './GlasswareForm.vue'

const { t } = useI18n()

const bottlesList = ref([])
const alertInfo = ref('')

const showForm = ref(false)
const editingBottle = ref(null)
const isEditMode = ref(false)

// Filter & Search States
const searchQuery = ref('')
const capacityFilter = ref('all') // 'all', 'small', 'medium', 'large'
const priceFilter = ref('all') // 'all', 'budget', 'mid', 'premium'

// Pagination States
const currentPage = ref(1)
const itemsPerPage = ref(10) // Quantities shown per active page snapshot

// 1. Process local disk files safely into base64 URLs over the Electron bridge
const reloadData = async () => {
  const botRes = await window.api.getBottles()
  if (botRes?.success) {
    const rawBottles = botRes.data
    for (const bottle of rawBottles) {
      if (!bottle.imagePath) continue
      // Skip if already in base64 format
      if (typeof bottle.imagePath === 'string' && bottle.imagePath.startsWith('data:image/'))
        continue

      const base64Result = await window.api.readImageBase64(bottle.imagePath)
      if (base64Result?.success) {
        bottle.imagePath = base64Result.data
      } else {
        bottle.imagePath = null
      }
    }
    bottlesList.value = rawBottles
  }
}

// 2. Uniform sanitization utility for cross-platform local rendering stability
const formatBottleImagePath = (rawPath) => {
  if (!rawPath) return ''
  if (rawPath.startsWith('data:image/')) return rawPath
  let cleanPath = rawPath.replace(/\\/g, '/')
  cleanPath = cleanPath.replace(/^file:\/\//i, '')
  return `file://${cleanPath}`
}

const handleImageError = (event) => {
  event.target.style.display = 'none'
}

// 1. Master Filtering Pipeline Array
const filteredBottles = computed(() => {
  return bottlesList.value.filter((b) => {
    const matchesSearch = b.name.toLowerCase().includes(searchQuery.value.toLowerCase())

    let matchesCapacity = true
    if (capacityFilter.value === 'small') {
      matchesCapacity = b.capacityMl <= 30
    } else if (capacityFilter.value === 'medium') {
      matchesCapacity = b.capacityMl > 30 && b.capacityMl <= 60
    } else if (capacityFilter.value === 'large') {
      matchesCapacity = b.capacityMl > 60
    }

    let matchesPrice = true
    const price = parseFloat(b.baseRetailPrice || 0)
    if (priceFilter.value === 'budget') {
      matchesPrice = price <= 500
    } else if (priceFilter.value === 'mid') {
      matchesPrice = price > 500 && price <= 1500
    } else if (priceFilter.value === 'premium') {
      matchesPrice = price > 1500
    }

    return matchesSearch && matchesCapacity && matchesPrice
  })
})

// 2. Pagination Math Engine
const totalPages = computed(() => {
  return Math.ceil(filteredBottles.value.length / itemsPerPage.value) || 1
})

// 3. Chunk Slicing Scriptor Pipeline
const paginatedBottles = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value
  const end = start + itemsPerPage.value
  return filteredBottles.value.slice(start, end)
})

// Reset pointer to page 1 whenever search tags or configurations warp
watch([searchQuery, capacityFilter, priceFilter], () => {
  currentPage.value = 1
})

const changePage = (page) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
  }
}

const handleOpenCreate = () => {
  isEditMode.value = false
  editingBottle.value = {
    name: '',
    capacityMl: '',
    bottleCost: '',
    baseRetailPrice: '',
    stock: 0,
    imagePath: ''
  }
  showForm.value = true
}

const handleOpenEdit = (bottle) => {
  isEditMode.value = true
  editingBottle.value = bottle
  showForm.value = true
}

const handleFormSaved = (msg) => {
  showForm.value = false
  triggerToast(msg)
  reloadData()
}

const handleDelete = async (id, name) => {
  if (confirm(t('glassware.deleteConfirm', { name }))) {
    const res = await window.api.deleteBottle?.(id)
    if (res?.success) {
      triggerToast(t('glassware.deleteSuccess'))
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
        <h1 class="header-title">{{ t('glassware.pageTitle') }}</h1>
        <p class="header-subtitle">{{ t('glassware.pageSubtitle') }}</p>
      </div>
      <button type="button" class="btn btn-action-add" @click="handleOpenCreate">
        {{ t('glassware.addNew') }}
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
            :placeholder="t('glassware.searchPlaceholder')"
          />
        </div>
        <div class="filters-group">
          <div class="filter-box">
            <label for="filter-capacity">{{ t('glassware.capacityLabel') }}</label>
            <select id="filter-capacity" v-model="capacityFilter" class="form-select-filter">
              <option value="all">{{ t('glassware.allSizes') }}</option>
              <option value="small">{{ t('glassware.small') }}</option>
              <option value="medium">{{ t('glassware.medium') }}</option>
              <option value="large">{{ t('glassware.large') }}</option>
            </select>
          </div>
          <div class="filter-box">
            <label for="filter-price">{{ t('glassware.priceLabel') }}</label>
            <select id="filter-price" v-model="priceFilter" class="form-select-filter">
              <option value="all">{{ t('glassware.allPrices') }}</option>
              <option value="budget">{{ t('glassware.budget') }}</option>
              <option value="mid">{{ t('glassware.mid') }}</option>
              <option value="premium">{{ t('glassware.premium') }}</option>
            </select>
          </div>
        </div>
      </div>

      <section class="table-card">
        <h3 class="card-title">{{ t('glassware.tableTitle') }}</h3>
        <div class="table-scroll-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ t('glassware.name') }}</th>
                <th>{{ t('glassware.capacity') }}</th>
                <th>{{ t('glassware.blend') }}</th>
                <th>{{ t('glassware.expense') }}</th>
                <th>{{ t('glassware.retail') }}</th>
                <th>{{ t('glassware.stock') }}</th>
                <th class="text-right">{{ t('glassware.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="paginatedBottles.length === 0">
                <td colspan="6" class="empty-table-state">
                  {{ bottlesList.length === 0 ? t('glassware.empty') : t('glassware.noMatch') }}
                </td>
              </tr>
              <tr v-for="b in paginatedBottles" :key="b.id" class="table-row">
                <td class="font-bold text-highlight flex items-center gap-3">
                  <div class="table-thumb-preview" v-if="b.imagePath">
                    <img
                      :src="formatBottleImagePath(b.imagePath)"
                      @error="handleImageError"
                      alt="Preview Thumbnail"
                    />
                  </div>
                  <span class="bottle-name">
                    <Wine :size="16" class="bottle-icon" aria-hidden="true" />
                    {{ b.name }}
                  </span>
                </td>
                <td class="font-mono">{{ b.capacityMl }} ml</td>
                <td class="text-muted">{{ t('glassware.formRatioValue') }}</td>
                <td>{{ b.bottleCost }} DA</td>
                <td class="font-mono font-bold text-accent">{{ b.baseRetailPrice }} DA</td>
                <td class="font-mono" :class="b.stock <= 0 ? 'text-danger' : 'text-success'">
                  <span>{{ b.stock ?? 0 }}</span>
                  <!-- Low Stock Red Chip -->
                  <span v-if="(b.stock ?? 0) < 5" class="low-stock-chip">
                    {{ t('glassware.lowStockAlert', 'Low') }}
                  </span>
                </td>
                <td class="text-right actions-column">
                  <button type="button" class="action-btn edit" @click="handleOpenEdit(b)">
                    {{ t('common.edit') }}
                  </button>
                  <button
                    type="button"
                    class="action-btn delete"
                    @click="handleDelete(b.id, b.name)"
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
            <b>{{ Math.min(currentPage * itemsPerPage, filteredBottles.length) }}</b>
            {{ t('dashboard.of') }} <b>{{ filteredBottles.length }}</b>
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
      <GlasswareForm
        v-if="showForm"
        :bottle-data="editingBottle"
        :is-editing="isEditMode"
        @saved="handleFormSaved"
        @cancel="showForm = false"
      />
    </transition>
  </div>
</template>

<style scoped>
/* Keeping all your intact layout design metrics safely preserved */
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
}
.bottle-name {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.bottle-icon {
  color: var(--text-muted);
  flex-shrink: 0;
}
.form-control-search {
  width: 100%;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 10px 12px 10px 36px;
  font-size: 0.85rem;
  color: #ffffff;
  outline: none;
}

.filters-group {
  display: flex;
  align-items: center;
  gap: 20px;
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
.text-accent {
  color: #34d399;
}
.table-thumb-preview {
  width: 24px;
  height: 24px;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  overflow: hidden;
  display: inline-block;
  vertical-align: middle;
  margin-right: 8px;
}
.table-thumb-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.empty-table-state {
  text-align: center;
  color: var(--text-muted);
  padding: 40px 0 !important;
  font-style: italic;
}

/* Added Pagination Style Matrix */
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
.low-stock-chip {
  display: inline-block;
  background-color: rgba(244, 63, 94, 0.15);
  border: 1px solid var(--color-danger);
  color: var(--color-danger);
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  padding: 1px 6px;
  border-radius: 4px;
  margin-left: 8px;
  letter-spacing: 0.02em;
  vertical-align: middle;
}
@media (max-width: 820px) {
  .toolbar-card {
    flex-direction: column;
    align-items: stretch;
    gap: 16px;
  }
  .filters-group {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .filter-box {
    justify-content: space-between;
  }
}
</style>
