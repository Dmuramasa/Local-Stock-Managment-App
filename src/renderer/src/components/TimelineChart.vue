<script setup>
import { ref, computed, onActivated, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Search } from 'lucide-vue-next'

const { t } = useI18n()

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

const props = defineProps({
  sales: { type: Array, required: true },
  products: { type: Array, required: true },
  selectedProduct: { type: [String, Number], default: 'all' }
})

const emit = defineEmits(['update:selectedProduct'])

// Granularity state: 'day' | 'month' | 'year'
const timeGranularity = ref('day')

// Custom Search Dropdown States
const isDropdownOpen = ref(false)
const dropdownSearchQuery = ref('')
const dropdownRef = ref(null)
const isLightTheme = ref(document.documentElement.dataset.theme === 'light')

const syncTheme = () => {
  isLightTheme.value = document.documentElement.dataset.theme === 'light'
}

const internalSelectedProduct = computed({
  get: () => props.selectedProduct,
  set: (val) => emit('update:selectedProduct', val)
})

// Compute currently active selection text to display in the button trigger field
const selectedProductLabel = computed(() => {
  if (internalSelectedProduct.value === 'all') return t('dashboard.allCombinedSales')
  const found = props.products.find((p) => String(p.id) === String(internalSelectedProduct.value))
  return found ? t('dashboard.onlyProduct', { name: found.name }) : t('dashboard.allCombinedSales')
})

// Filter dropdown products locally based on user search string
const filteredDropdownProducts = computed(() => {
  const query = dropdownSearchQuery.value.toLowerCase().trim()
  if (!query) return props.products
  return props.products.filter((p) => p.name.toLowerCase().includes(query))
})

const selectProductOption = (val) => {
  internalSelectedProduct.value = val
  isDropdownOpen.value = false
  dropdownSearchQuery.value = '' // Clear query upon picking item
}

// Close dropdown if user clicks outside component frame
const handleClickOutside = (e) => {
  if (dropdownRef.value && !dropdownRef.value.contains(e.target)) {
    isDropdownOpen.value = false
    dropdownSearchQuery.value = ''
  }
}

onActivated(() => {
  syncTheme()
  window.addEventListener('click', handleClickOutside)
  window.addEventListener('app-theme-changed', syncTheme)
})

onBeforeUnmount(() => {
  window.removeEventListener('click', handleClickOutside)
  window.removeEventListener('app-theme-changed', syncTheme)
})

// Core Processing Pipeline: Filter, Group, and Aggregate sales data
const chartData = computed(() => {
  // 1. Filter sales by product selection
  const targetSales = props.sales.filter((sale) => {
    if (internalSelectedProduct.value === 'all') return true
    return sale.items?.some(
      (item) => String(item.product?.id) === String(internalSelectedProduct.value)
    )
  })

  // 2. Group revenues by sub-intervals based on granularity selection
  const aggregations = {}

  targetSales.forEach((sale) => {
    const dateObj = new Date(sale.createdAt)
    let displayLabel = ''
    let sortKey = ''

    if (timeGranularity.value === 'day') {
      const today = new Date()
      if (
        dateObj.getDate() !== today.getDate() ||
        dateObj.getMonth() !== today.getMonth() ||
        dateObj.getFullYear() !== today.getFullYear()
      ) {
        return
      }

      const hour = String(dateObj.getHours()).padStart(2, '0')
      displayLabel = `${hour}:00`
      sortKey = hour
    } else if (timeGranularity.value === 'month') {
      displayLabel = dateObj.toLocaleDateString([], { month: 'short', day: '2-digit' })
      sortKey = dateObj.toISOString().split('T')[0]
    } else if (timeGranularity.value === 'year') {
      displayLabel = dateObj.toLocaleDateString([], { month: 'short', year: 'numeric' })
      const monthStr = String(dateObj.getMonth() + 1).padStart(2, '0')
      sortKey = `${dateObj.getFullYear()}-${monthStr}`
    }

    if (!aggregations[sortKey]) {
      aggregations[sortKey] = {
        label: displayLabel,
        revenue: 0
      }
    }
    aggregations[sortKey].revenue += sale.totalRevenue
  })

  // 3. Sort keys chronologically so timelines read correctly from left to right
  const sortedSortKeys = Object.keys(aggregations).sort()

  const displayLabels = sortedSortKeys.map((key) => aggregations[key].label)
  const dataPoints = sortedSortKeys.map((key) => aggregations[key].revenue)

  return {
    labels: displayLabels,
    datasets: [
      {
        label: t('dashboard.revenueChartLabel'),
        data: dataPoints,
        borderColor: '#34d399',
        backgroundColor: 'rgba(52, 211, 153, 0.08)',
        borderWidth: 2.5,
        tension: 0.2,
        fill: true,
        pointBackgroundColor: '#34d399',
        pointHoverRadius: 6
      }
    ]
  }
})

const chartOptions = computed(() => {
  const textColor = isLightTheme.value ? '#64748b' : '#8e8e9b'
  const gridColor = isLightTheme.value ? '#e2e8f0' : '#2d2d34'

  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: isLightTheme.value ? '#ffffff' : '#1e1e24',
        titleColor: textColor,
        bodyColor: isLightTheme.value ? '#1f2937' : '#fff',
        borderColor: gridColor,
        borderWidth: 1,
        padding: 10
      }
    },
    scales: {
      x: {
        grid: { color: gridColor, drawTicks: false },
        ticks: { color: textColor, maxRotation: 45, minRotation: 0 }
      },
      y: {
        grid: { color: gridColor },
        ticks: { color: textColor },
        beginAtZero: true
      }
    }
  }
})
</script>

<template>
  <div class="chart-card">
    <div class="chart-header">
      <div class="title-and-tabs">
        <h4 class="chart-title">{{ t('dashboard.timelineTitle') }}</h4>

        <div class="granularity-toggle">
          <button
            type="button"
            :class="{ active: timeGranularity === 'day' }"
            @click="timeGranularity = 'day'"
          >
            {{ t('dashboard.dayGranularity') }}
          </button>
          <button
            type="button"
            :class="{ active: timeGranularity === 'month' }"
            @click="timeGranularity = 'month'"
          >
            {{ t('dashboard.monthGranularity') }}
          </button>
          <button
            type="button"
            :class="{ active: timeGranularity === 'year' }"
            @click="timeGranularity = 'year'"
          >
            {{ t('dashboard.yearGranularity') }}
          </button>
        </div>
      </div>

      <div class="searchable-dropdown" ref="dropdownRef">
        <button
          type="button"
          class="dropdown-trigger-btn"
          @click="isDropdownOpen = !isDropdownOpen"
        >
          <span>{{ selectedProductLabel }}</span>
          <span class="chevron-icon">▼</span>
        </button>

        <div v-if="isDropdownOpen" class="dropdown-popover-menu">
          <div class="dropdown-search-wrapper">
            <Search :size="15" class="dropdown-search-icon" aria-hidden="true" />
            <input
              type="text"
              v-model="dropdownSearchQuery"
              class="dropdown-search-field"
              :placeholder="t('dashboard.filterProductsPlaceholder')"
              :aria-label="t('dashboard.filterProductsPlaceholder')"
              @click.stop
            />
          </div>

          <div class="dropdown-options-viewport">
            <div
              class="dropdown-option-item"
              :class="{ 'option-active': internalSelectedProduct === 'all' }"
              @click="selectProductOption('all')"
            >
              {{ t('dashboard.allCombinedSales') }}
            </div>

            <div
              v-for="p in filteredDropdownProducts"
              :key="p.id"
              class="dropdown-option-item"
              :class="{ 'option-active': String(internalSelectedProduct) === String(p.id) }"
              @click="selectProductOption(p.id)"
            >
              {{ t('dashboard.onlyProduct', { name: p.name }) }}
            </div>

            <div
              v-if="filteredDropdownProducts.length === 0 && dropdownSearchQuery"
              class="dropdown-empty-state"
            >
              {{ t('dashboard.noMatchingProducts') }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="chart-wrapper">
      <p v-if="sales.length === 0" class="empty-notice">
        {{ t('dashboard.noTimelineRecords') }}
      </p>
      <Line v-else :data="chartData" :options="chartOptions" />
    </div>
  </div>
</template>

<style scoped>
.chart-card {
  background-color: #18181c;
  border: 1px solid #2d2d34;
  border-radius: 14px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  height: 290px;
}
.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  gap: 12px;
}
.title-and-tabs {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.chart-title {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #8e8e9b;
  letter-spacing: 0.05em;
}

/* Segmented Control Styles */
.granularity-toggle {
  display: flex;
  background-color: #222227;
  padding: 2px;
  border-radius: 6px;
  border: 1px solid #2d2d34;
  width: max-content;
}
.granularity-toggle button {
  background: none;
  border: none;
  color: #8e8e9b;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 4px 12px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.granularity-toggle button.active {
  background-color: #2d2d34;
  color: #34d399;
}

/* Custom Searchable Dropdown CSS Rules matching theme */
.searchable-dropdown {
  position: relative;
  width: 220px;
  align-self: flex-start;
}
.dropdown-trigger-btn {
  width: 100%;
  background-color: #222227;
  border: 1px solid #2d2d34;
  color: #fff;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 0.8rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  text-align: left;
}
.dropdown-trigger-btn:focus {
  border-color: #34d399;
}
.chevron-icon {
  font-size: 0.6rem;
  color: #8e8e9b;
  margin-left: 8px;
}
.dropdown-popover-menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  width: 100%;
  background-color: #1e1e24;
  border: 1px solid #2d2d34;
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);
  z-index: 100;
  display: flex;
  flex-direction: column;
  max-height: 240px;
}
.dropdown-search-wrapper {
  position: relative;
  padding: 8px;
  border-bottom: 1px solid #2d2d34;
}
.dropdown-search-icon {
  position: absolute;
  top: 50%;
  left: 18px;
  color: #8e8e9b;
  pointer-events: none;
  transform: translateY(-50%);
}
.dropdown-search-field {
  width: 100%;
  box-sizing: border-box;
  background-color: #141416;
  border: 1px solid #2d2d34;
  color: #fff;
  padding: 8px 10px 8px 32px;
  border-radius: 6px;
  font-size: 0.75rem;
  outline: none;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.dropdown-search-field::placeholder {
  color: #8e8e9b;
}
.dropdown-search-field:focus {
  border-color: #34d399;
  box-shadow: 0 0 0 2px rgba(52, 211, 153, 0.16);
}
.dropdown-options-viewport {
  overflow-y: auto;
  flex: 1;
}
.dropdown-option-item {
  padding: 8px 12px;
  color: #d1d1d6;
  font-size: 0.8rem;
  cursor: pointer;
  transition: background-color 0.1s;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dropdown-option-item:hover {
  background-color: #2d2d34;
  color: #fff;
}
.dropdown-option-item.option-active {
  background-color: rgba(52, 211, 153, 0.15);
  color: #34d399;
  font-weight: 600;
}
.dropdown-empty-state {
  padding: 12px;
  color: #8e8e9b;
  font-size: 0.75rem;
  text-align: center;
  font-style: italic;
}

/* Custom Scrollbar for Popover Options */
.dropdown-options-viewport::-webkit-scrollbar {
  width: 6px;
}
.dropdown-options-viewport::-webkit-scrollbar-track {
  background: #1e1e24;
}
.dropdown-options-viewport::-webkit-scrollbar-thumb {
  background: #2d2d34;
  border-radius: 3px;
}

.chart-wrapper {
  flex: 1;
  min-height: 0;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.empty-notice {
  font-size: 0.8rem;
  color: #8e8e9b;
  font-style: italic;
  text-align: center;
}

@media (max-width: 540px) {
  .chart-header {
    flex-direction: column;
    align-items: flex-start;
  }
  .searchable-dropdown {
    align-self: stretch;
    width: 100%;
  }
}
</style>
