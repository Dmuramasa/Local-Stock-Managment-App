<script setup>
import { ref, onMounted } from 'vue'

// Component Data States
const products = ref([])
const isLoading = ref(false)
const errorMessage = ref('')

// Modal View Controls
const showFormModal = ref(false)
const isEditing = ref(false)
const currentProductId = ref(null)

// Reactive Form Inputs
const form = ref({
  name: '',
  barcode: '',
  buyingCost: 0,
  sellingPrice: 0
})

// Fetch all inventory items
const fetchProducts = async () => {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const response = await window.api.getAllProducts()
    if (response.success) {
      products.value = response.data
    } else {
      errorMessage.value = response.error || 'Failed to fetch inventory data.'
    }
  } catch (err) {
    errorMessage.value = 'Failed to connect to the database bridge.'
  } finally {
    isLoading.value = false
  }
}

// Open modal for a Brand New item
const openCreateModal = () => {
  isEditing.value = false
  currentProductId.value = null
  form.value = { name: '', barcode: '', buyingCost: 0, sellingPrice: 0 }
  showFormModal.value = true
}

// Open modal with Pre-filled values for Updating
const openEditModal = (product) => {
  isEditing.value = true
  currentProductId.value = product.id
  form.value = {
    name: product.name,
    barcode: product.barcode || '',
    buyingCost: product.buyingCost,
    sellingPrice: product.sellingPrice
  }
  showFormModal.value = true
}

// Submit Form (Handles both Create or Update routes)
const handleFormSubmit = async () => {
  if (!form.value.name) return alert('Product Name is required')

  try {
    let response
    if (isEditing.value) {
      response = await window.api.updateProduct(currentProductId.value, { ...form.value })
    } else {
      response = await window.api.createProduct({ ...form.value })
    }

    if (response.success) {
      showFormModal.value = false
      await fetchProducts() // Reload table data cleanly
    } else {
      alert(response.error || 'Operation failed.')
    }
  } catch (err) {
    alert('Error connecting to backend channels.')
  }
}

// Trigger Row Deletion
const handleDeleteProduct = async (id, name) => {
  if (confirm(`Are you sure you want to delete "${name}"?`)) {
    try {
      const response = await window.api.deleteProduct(id)
      if (response.success) {
        await fetchProducts()
      } else {
        alert(response.error || 'Could not delete item.')
      }
    } catch (err) {
      alert('Error connecting to backend channels.')
    }
  }
}

// Load inventory on component mount
onMounted(() => {
  fetchProducts()
})
</script>

<template>
  <div class="w-full bg-slate-50 min-h-screen p-6">
    <div class="flex justify-between items-center mb-6">
      <div>
        <h1 class="text-2xl font-bold text-slate-800">📦 Inventory Control</h1>
        <p class="text-xs text-slate-500 mt-1">Manage product registers, barcodes, and pricing parameters</p>
      </div>
      <button 
        @click="openCreateModal"
        class="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-semibold rounded-md shadow-sm transition-colors flex items-center gap-1"
      >
        <span>+</span> Add Product
      </button>
    </div>

    <div v-if="errorMessage" class="mb-4 p-4 text-sm text-red-600 bg-red-50 rounded-lg border border-red-200">
      <strong>Error:</strong> {{ errorMessage }}
    </div>

    <div v-if="isLoading" class="p-12 text-center text-slate-400 bg-white rounded-lg border border-slate-200 shadow-sm">
      Loading products catalog records...
    </div>

    <div v-else class="bg-white shadow-sm rounded-lg overflow-hidden border border-slate-200">
      <table class="w-full text-left border-collapse">
        <thead class="bg-slate-50 border-b border-slate-200">
          <tr>
            <th class="p-3 text-xs font-bold uppercase tracking-wider text-slate-500">Barcode</th>
            <th class="p-3 text-xs font-bold uppercase tracking-wider text-slate-500">Product Name</th>
            <th class="p-3 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Cost Price</th>
            <th class="p-3 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Selling Price</th>
            <th class="p-3 text-xs font-bold uppercase tracking-wider text-slate-500 text-center w-36">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-if="products.length === 0">
            <td colSpan="5" class="p-12 text-center text-slate-400 bg-slate-25">
              No products found in system registry. Click "Add Product" to initialize tracking data.
            </td>
          </tr>
          
          <tr v-for="item in products" :key="item.id" class="hover:bg-slate-50 transition-colors">
            <td class="p-3 font-mono text-sm text-slate-500">{{ item.barcode || '---' }}</td>
            <td class="p-3 font-medium text-slate-800">{{ item.name }}</td>
            <td class="p-3 text-right text-slate-600">{{ item.buyingCost.toFixed(2) }} DA</td>
            <td class="p-3 text-right font-semibold text-emerald-600">{{ item.sellingPrice.toFixed(2) }} DA</td>
            <td class="p-3 text-center">
              <div class="flex justify-center gap-2">
                <button 
                  @click="openEditModal(item)"
                  class="px-2 py-1 text-xs font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 transition-colors"
                >
                  Edit
                </button>
                <button 
                  @click="handleDeleteProduct(item.id, item.name)"
                  class="px-2 py-1 text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded hover:bg-red-100 transition-colors"
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="showFormModal" class="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div class="bg-white rounded-lg shadow-xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div class="bg-slate-900 p-4 text-white flex justify-between items-center">
          <h3 class="font-bold text-lg">{{ isEditing ? '📝 Modify Product' : '📦 Register New Product' }}</h3>
          <button @click="showFormModal = false" class="text-slate-400 hover:text-white text-xl font-bold">&times;</button>
        </div>

        <form @submit.prevent="handleFormSubmit" class="p-6 space-y-4">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">Product Title</label>
            <input v-model="form.name" type="text" required placeholder="e.g., Coca-Cola 1.5L" class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500" />
          </div>

          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">Barcode Reference (Optional)</label>
            <input v-model="form.barcode" type="text" placeholder="Scan or type bar numbers" class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500" />
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">Cost Price (DA)</label>
              <input v-model.number="form.buyingCost" type="number" step="0.01" min="0" class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">Selling Price (DA)</label>
              <input v-model.number="form.sellingPrice" type="number" step="0.01" min="0" class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm font-semibold text-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500" />
            </div>
          </div>

          <div class="pt-4 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" @click="showFormModal = false" class="px-4 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
              Cancel
            </button>
            <button type="submit" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-sm font-medium shadow-sm transition-colors">
              {{ isEditing ? 'Save Changes' : 'Save Product' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>