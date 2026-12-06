<script setup>
import { ref, computed, onActivated, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { Bar } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js'
import {
  CalendarDays,
  ChartNoAxesCombined,
  Clock3,
  Droplet,
  Package,
  Search,
  X
} from 'lucide-vue-next'

const { t } = useI18n()

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

const props = defineProps({
  sales: { type: Array, required: true },
  products: { type: Array, required: true },
  selectedProducts: { type: Array, default: () => [] }
})

const emit = defineEmits(['toggle-product'])

// Custom Search Dropdown States
const isDropdownOpen = ref(false)
const dropdownSearchQuery = ref('')
const dropdownRef = ref(null)
const isLightTheme = ref(document.documentElement.dataset.theme === 'light')

const syncTheme = () => {
  isLightTheme.value = document.documentElement.dataset.theme === 'light'
}

const handleToggle = (id) => {
  emit('toggle-product', id)
}

// Filter dropdown list based on user search query
const filteredDropdownProducts = computed(() => {
  const query = dropdownSearchQuery.value.toLowerCase().trim()
  if (!query) return props.products
  return props.products.filter((p) => p.name.toLowerCase().includes(query))
})

// Close dropdown on clicking outside component frame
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

// Map selection into ChartJS structure
const chartData = computed(() => {
  const selectedData = props.selectedProducts.map((prodId) => {
    const product = props.products.find((p) => String(p.id) === String(prodId))
    const totalUnitsSold = props.sales.reduce((sum, sale) => {
      const matchItems =
        sale.items?.filter((item) => String(item.product?.id) === String(prodId)) || []
      return sum + matchItems.reduce((iSum, item) => iSum + (item.quantitySold || 0), 0)
    }, 0)
    return { name: product?.name || t('common.unknown'), units: totalUnitsSold }
  })

  return {
    labels: selectedData.map((d) => d.name),
    datasets: [
      {
        label: t('dashboard.unitsSold'),
        backgroundColor: ['#c084fc', '#a855f7', '#818cf8', '#6366f1', '#4f46e5'],
        borderRadius: 6,
        data: selectedData.map((d) => d.units)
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
        borderWidth: 1
      }
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: textColor } },
      y: { grid: { color: gridColor }, ticks: { color: textColor, precision: 0 } }
    }
  }
})
</script>

<template>
  <div class="chart-card">
    <div class="chart-header">
      <h4 class="chart-title">{{ t('dashboard.comparisonTitle') }}</h4>

      <div class="searchable-dropdown" ref="dropdownRef">
        <button
          type="button"
          class="dropdown-trigger-btn"
          @click="isDropdownOpen = !isDropdownOpen"
        >
          <span>
            {{
              selectedProducts.length === 0
                ? t('dashboard.selectProducts')
                : t('dashboard.selectedCount', { count: selectedProducts.length })
            }}
          </span>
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
              v-for="p in filteredDropdownProducts"
              :key="p.id"
              class="dropdown-option-item"
              :class="{
                'option-active': selectedProducts.includes(p.id),
                'option-disabled': !selectedProducts.includes(p.id) && selectedProducts.length >= 5
              }"
              @click="handleToggle(p.id)"
            >
              <span class="checkbox-indicator">{{
                selectedProducts.includes(p.id) ? '✓' : ''
              }}</span>
              <span class="option-text">Description: {{ p.name }}</span>
            </div>

            <div
              v-if="filteredDropdownProducts.length === 0 && dropdownSearchQuery"
              class="dropdown-empty-state"
            >
              No matching products found
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="selectedProducts.length > 0" class="active-badge-container">
      <span
        v-for="prodId in selectedProducts"
        :key="prodId"
        class="active-product-pill"
        @click="handleToggle(prodId)"
      >
        {{
          props.products.find((p) => String(p.id) === String(prodId))?.name || t('common.unknown')
        }}
        <span class="remove-pill-x">✕</span>
      </span>
    </div>

    <div class="chart-wrapper">
      <p v-if="selectedProducts.length === 0" class="empty-notice">
        {{ t('dashboard.comparePrompt') }}
      </p>
      <Bar v-else :data="chartData" :options="chartOptions" />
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
  height: 290px; /* Slight bump to comfortably fit badges + chart area */
}
.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  gap: 12px;
}
.chart-title {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #8e8e9b;
  letter-spacing: 0.05em;
}

/* Custom Searchable Dropdown Styles */
.searchable-dropdown {
  position: relative;
  width: 220px;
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
  border-color: #c084fc;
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
  max-height: 200px;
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
  border-color: #c084fc;
  box-shadow: 0 0 0 2px rgba(192, 132, 252, 0.18);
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
  display: flex;
  align-items: center;
}
.dropdown-option-item:hover:not(.option-disabled) {
  background-color: #2d2d34;
  color: #fff;
}
.dropdown-option-item.option-active {
  background-color: rgba(192, 132, 252, 0.15);
  color: #c084fc;
  font-weight: 600;
}
.dropdown-option-item.option-disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.checkbox-indicator {
  width: 14px;
  font-size: 0.75rem;
  margin-right: 8px;
  color: #c084fc;
  font-weight: bold;
}
.option-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dropdown-empty-state {
  padding: 12px;
  color: #8e8e9b;
  font-size: 0.75rem;
  text-align: center;
  font-style: italic;
}

/* Selected Active Badges Box layout */
.active-badge-container {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.active-product-pill {
  background-color: rgba(192, 132, 252, 0.1);
  border: 1px solid rgba(192, 132, 252, 0.3);
  color: #c084fc;
  padding: 3px 8px;
  border-radius: 12px;
  font-size: 0.7rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  cursor: pointer;
}
.active-product-pill:hover {
  background-color: rgba(239, 68, 68, 0.1);
  border-color: rgba(239, 68, 68, 0.4);
  color: #f87171;
}
.remove-pill-x {
  margin-left: 6px;
  font-size: 0.65rem;
  opacity: 0.7;
}

/* Custom Scrollbar */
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
    width: 100%;
  }
}
</style>
