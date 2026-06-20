<script setup>
import { ref } from 'vue'
import LoginView from './components/LoginView.vue'
import ProductManager from './components/ProductManager.vue'

// Global core session states
const isLoggedIn = ref(false)
const currentView = ref('products') // Tracks active page: 'products' or 'sales'

const handleLoginSuccess = () => {
  isLoggedIn.value = true
}

const logout = () => {
  isLoggedIn.value = false
  currentView.value = 'products' // Reset to default view on lock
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
              <span class="text-[10px] uppercase font-bold tracking-widest text-emerald-400">V2.0 Active</span>
            </div>
          </div>

          <nav class="p-4 space-y-1">
            <button 
              @click="currentView = 'products'"
              :class="[
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all group duration-150',
                currentView === 'products' 
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/20 font-semibold' 
                  : 'hover:bg-slate-800 hover:text-slate-100'
              ]"
            >
              <span>📋</span>
              <span>Inventory Products</span>
            </button>

            <button 
              @click="currentView = 'sales'"
              :class="[
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all group duration-150',
                currentView === 'sales' 
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/20 font-semibold' 
                  : 'hover:bg-slate-800 hover:text-slate-100'
              ]"
            >
              <span>📊</span>
              <span>Sales Registers</span>
            </button>
          </nav>
        </div>

        <div class="p-4 border-t border-slate-800 bg-slate-950/50">
          <button 
            @click="logout" 
            class="w-full flex items-center justify-center gap-2 py-2 px-4 rounded border border-slate-700 hover:border-red-900 text-xs font-semibold bg-slate-800 text-slate-400 hover:bg-red-950/60 hover:text-red-400 transition-colors"
          >
            <span>🔒</span> Lock Application
          </button>
        </div>
      </aside>

      <main class="flex-1 bg-slate-50 overflow-y-auto flex flex-col">
        
        <div v-if="currentView === 'products'" class="flex-1">
          <ProductManager />
        </div>
        
        <div v-else-if="currentView === 'sales'" class="flex-1 p-6 flex flex-col justify-center items-center text-slate-400">
          <span class="text-4xl mb-2">📊</span>
          <h3 class="text-lg font-semibold text-slate-700">Sales Dashboard View</h3>
          <p class="text-xs max-w-xs text-center mt-1">This module will contain your historical logs, total transaction turnover summaries, and cashier logs.</p>
        </div>

      </main>
    </div>

  </div>
</template>