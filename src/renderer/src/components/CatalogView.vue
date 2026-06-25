<script setup>
import { ref, onMounted } from 'vue'

const activeSubTab = ref('products') // 'products' or 'bottles'

// Form Submission States
const newProduct = ref({ barcode: '', name: '', costPerMl: '', priceMultiplier: 1, stockMl: '' })
const newBottle = ref({ name: '', capacityMl: '', oilPercentage: 30, bottleCost: '', baseRetailPrice: '' })

// Live Reactive Table Arrays
const productsList = ref([])
const bottlesList = ref([])
const alertInfo = ref('')

const reloadCatalogData = async () => {
  const prodRes = await window.api.getProducts()
  if (prodRes.success) productsList.value = prodRes.data

  const botRes = await window.api.getBottles()
  if (botRes.success) bottlesList.value = botRes.data
}

const handleAddProduct = async () => {
  if (!newProduct.value.barcode || !newProduct.value.name || !newProduct.value.costPerMl || !newProduct.value.stockMl) {
    return alert('Please fill in all product asset form variables cleanly.')
  }
  const res = await window.api.createProduct({ ...newProduct.value })
  if (res.success) {
    triggerToast('Perfume oil asset registered successfully.')
    newProduct.value = { barcode: '', name: '', costPerMl: '', priceMultiplier: 1, stockMl: '' }
    reloadCatalogData()
  }
}

const handleAddBottle = async () => {
  if (!newBottle.value.name || !newBottle.value.capacityMl || !newBottle.value.bottleCost || !newBottle.value.baseRetailPrice) {
    return alert('Please fill out all glass glassware structural configuration slots.')
  }
  const res = await window.api.createBottle({ ...newBottle.value })
  if (res.success) {
    triggerToast('Glassware specification set saved.')
    newBottle.value = { name: '', capacityMl: '', oilPercentage: 30, bottleCost: '', baseRetailPrice: '' }
    reloadCatalogData()
  }
}

const triggerToast = (msg) => {
  alertInfo.value = msg
  setTimeout(() => { alertInfo.value = '' }, 3000)
}

onMounted(() => { reloadCatalogData() })
</script>

<template>
  <div class="p-6 text-left">
    <div class="flex items-center justify-between border-b border-[#2b2b28] pb-4 mb-6">
      <div>
        <h1 class="text-xl font-bold text-white tracking-wide">Laboratory Vault Catalog</h1>
        <p class="text-xs text-slate-400">Configure concentrate fluid values, pricing multiplier brackets, and bottle assets</p>
      </div>
      <div class="flex bg-[#1c1c1a] border border-[#2b2b28] p-1 rounded-lg">
        <button 
          @click="activeSubTab = 'products'"
          :class="['px-4 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer', activeSubTab === 'products' ? 'bg-[#2a2a27] text-white' : 'text-slate-400']"
        >
          Oils Concentrate
        </button>
        <button 
          @click="activeSubTab = 'bottles'"
          :class="['px-4 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer', activeSubTab === 'bottles' ? 'bg-[#2a2a27] text-white' : 'text-slate-400']"
        >
          Glassware Sizes
        </button>
      </div>
    </div>

    <div v-if="alertInfo" class="mb-4 p-2 text-center text-xs font-bold bg-[#1b3123] border border-[#2a5438] text-emerald-200 rounded-lg">
      {{ alertInfo }}
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      
      <div class="lg:col-span-4 bg-[#1c1c1a] border border-[#2b2b28] rounded-xl p-5 space-y-4">
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">
          Add New {{ activeSubTab === 'products' ? 'Concentrate Scent Scent' : 'Glass Container Profile' }}
        </h3>
        
        <form v-if="activeSubTab === 'products'" @submit.prevent="handleAddProduct" class="space-y-3">
          <div>
            <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Barcode Identifier</label>
            <input v-model="newProduct.barcode" type="text" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]" placeholder="e.g., 613000..." />
          </div>
          <div>
            <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Concentrate Scent Scent Name</label>
            <input v-model="newProduct.name" type="text" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]" placeholder="e.g., Bleu de Chanel Oil" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cost / ML (DA)</label>
              <input v-model.number="newProduct.costPerMl" type="number" step="0.01" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]" placeholder="12" />
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Initial Stock (ML)</label>
              <input v-model.number="newProduct.stockMl" type="number" step="0.1" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]" placeholder="1000" />
            </div>
          </div>
          <div>
            <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Pricing Tier X-Multiplier Factor</label>
            <select v-model.number="newProduct.priceMultiplier" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]">
              <option :value="1">X1 Standard Option</option>
              <option :value="2">X2 Premium Choice</option>
              <option :value="3">X3 Luxury Tier</option>
            </select>
          </div>
          <button type="submit" class="w-full py-2 bg-[#fcfcf9] hover:bg-[#efefe9] text-black text-xs font-bold rounded-lg transition-colors cursor-pointer pt-2">Save Concentrate Row</button>
        </form>

        <form v-else @submit.prevent="handleAddBottle" class="space-y-3">
          <div>
            <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Glassware Variant Display Name</label>
            <input v-model="newBottle.name" type="text" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]" placeholder="e.g., Imperial Crystal Flask" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Total Capacity (ML)</label>
              <input v-model.number="newBottle.capacityMl" type="number" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]" placeholder="50" />
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Oil Target Ratio (%)</label>
              <input v-model.number="newBottle.oilPercentage" type="number" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]" placeholder="30" />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Empty Glass Cost (DA)</label>
              <input v-model.number="newBottle.bottleCost" type="number" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]" placeholder="150" />
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Base Retail Price (DA)</label>
              <input v-model.number="newBottle.baseRetailPrice" type="number" class="w-full bg-[#161615] border border-[#2b2b28] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#52524c]" placeholder="450" />
            </div>
          </div>
          <button type="submit" class="w-full py-2 bg-[#fcfcf9] hover:bg-[#efefe9] text-black text-xs font-bold rounded-lg transition-colors cursor-pointer pt-2">Commit Bottle Blueprint</button>
        </form>
      </div>

      <div class="lg:col-span-8 bg-[#1c1c1a] border border-[#2b2b28] rounded-xl p-5 overflow-x-auto">
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Active Warehouse System Registry</h3>
        
        <table v-if="activeSubTab === 'products'" class="w-full text-left text-xs">
          <thead>
            <tr class="border-b border-[#2b2b28] text-slate-500 text-[10px] uppercase font-bold tracking-wider">
              <th class="py-2.5">Scent Concentrate</th>
              <th>Barcode</th>
              <th>Base Cost/ml</th>
              <th>Multiplier Tier</th>
              <th>Current Volume Balance</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#252522]">
            <tr v-for="p in productsList" :key="p.id" class="text-slate-300 hover:bg-[#21211f] transition-colors">
              <td class="py-3 font-bold text-white">{{ p.name }}</td>
              <td class="font-mono text-slate-400">{{ p.barcode }}</td>
              <td>{{ p.costPerMl }} DA</td>
              <td><span class="px-1.5 py-0.5 rounded bg-[#161615] font-mono text-amber-400 font-bold">X{{ p.priceMultiplier }}</span></td>
              <td class="font-mono font-bold" :class="p.stockMl < 100 ? 'text-red-400' : 'text-slate-300'">{{ p.stockMl.toFixed(1) }} ml</td>
            </tr>
          </tbody>
        </table>

        <table v-else class="w-full text-left text-xs">
          <thead>
            <tr class="border-b border-[#2b2b28] text-slate-500 text-[10px] uppercase font-bold tracking-wider">
              <th class="py-2.5">Glassware Description Name</th>
              <th>Capacity</th>
              <th>Standard Blend Ratio</th>
              <th>Glass Unit Expense</th>
              <th>Base Value Price</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#252522]">
            <tr v-for="b in bottlesList" :key="b.id" class="text-slate-300 hover:bg-[#21211f] transition-colors">
              <td class="py-3 font-bold text-white">🍾 {{ b.name }}</td>
              <td class="font-mono">{{ b.capacityMl }} ml</td>
              <td class="font-mono text-slate-400">{{ b.oilPercentage }} % concentration</td>
              <td>{{ b.bottleCost }} DA</td>
              <td class="font-mono font-bold text-emerald-400">{{ b.baseRetailPrice }} DA</td>
            </tr>
          </tbody>
        </table>
      </div>

    </div>
  </div>
</template>