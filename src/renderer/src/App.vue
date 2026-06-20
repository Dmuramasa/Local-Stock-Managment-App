<script setup>
import { ref } from 'vue'
import LoginView from './components/Login.vue'
import ProductManager from './components/pages/Products.vue'
import SalesDashboard from './components/pages/Sales.vue'

// Core application state
const isLoggedIn = ref(false)
const currentView = ref('products') // Active view tracker: 'products' or 'sales'

// Callback handler when LoginView component authorizes successfully
const handleLoginSuccess = () => {
  isLoggedIn.value = true
}

// Clear current session parameters and lock down structural panels
const logout = () => {
  isLoggedIn.value = false
  currentView.value = 'products' // Revert to catalog view default on lock
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex flex-col justify-center">
    
    <div v-if="!isLoggedIn" class="w-full py-12 sm:px-6 lg:px-8">
      <LoginView @login-success="handleLoginSuccess" />
    </div>

    <div v-else class="w-full h-screen flex overflow-hidden">
      
      <aside class="w-64 bg-slate-900 text-slate-300 flex flex-col justify-between shrink-0 border-r border-slate-800 shadow-xl">
        <div>
          <div class="p-5 border-b border-slate-800 bg-slate-950 flex items-center gap-3">
            <span class="text-xl">📦</span>
            <div>
              <h2 class="font-bold text-white tracking-wide text-sm">Store Tracker</h2>
              <span class="text-[10px] uppercase font-bold tracking-widest text-emerald-400">Database Secure</span>
            </div>
          </div>

          <nav class="p-4 space-y-1">
            <button 
              @click="currentView = 'products'"
              type="button"
              :class="[
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-150',
                currentView === 'products' 
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/20 font-semibold' 
                  : 'hover:bg-slate-800 hover:text-slate-100'
              ]"
            >
              <span class="text-base">📋</span>
              <span>Inventory Products</span>
            </button>

            <button 
              @click="currentView = 'sales'"
              type="button"
              :class="[
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-150',
                currentView === 'sales' 
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/20 font-semibold' 
                  : 'hover:bg-slate-800 hover:text-slate-100'
              ]"
            >
              <span class="text-base">📊</span>
              <span>Sales Registers</span>
            </button>
          </nav>
        </div>

        <div class="p-4 border-t border-slate-800 bg-slate-950/50">
          <button 
            @click="logout" 
            type="button"
            class="w-full flex items-center justify-center gap-2 py-2 px-4 rounded border border-slate-700 hover:border-red-900 text-xs font-semibold bg-slate-800 text-slate-400 hover:bg-red-950/60 hover:text-red-400 transition-colors cursor-pointer"
          >
            <span>🔒</span> Lock Application
          </button>
        </div>
      </aside>

      <main class="flex-1 bg-slate-50 overflow-y-auto flex flex-col">
        
        <div v-if="currentView === 'products'" class="flex-1">
          <ProductManager />
        </div>
        
        <div v-else-if="currentView === 'sales'" class="flex-1 ">
          <SalesDashboard />
        </div>

      </main>
    </div>

  </div>
</template>