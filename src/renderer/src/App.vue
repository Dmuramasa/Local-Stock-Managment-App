<script setup>
import { ref } from 'vue'
import PosView from './components/PosView.vue'
import CatalogView from './components/CatalogView.vue'
import DashboardView from './components/DashboardView.vue'

// Reactive state tracking the active page view row
const currentView = ref('pos')
</script>

<template>
  <div class="flex h-screen w-screen bg-[#161615] text-slate-200 font-sans overflow-hidden">
    
    <aside class="w-64 bg-[#1c1c1a] border-r border-[#2b2b28] flex flex-col justify-between p-5 select-none">
      <div class="space-y-6">
        <div class="px-2 py-1">
          <h2 class="text-sm font-black tracking-widest text-white uppercase">SCENT TRACKER</h2>
          <span class="text-[10px] font-bold text-slate-500 tracking-wider">v2.0 • LAB SYSTEM</span>
        </div>

        <nav class="space-y-1">
          <button 
            type="button"
            @click="currentView = 'pos'"
            :class="[
              'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-bold tracking-wide transition-all cursor-pointer text-left',
              currentView === 'pos' ? 'bg-[#2a2a27] text-white' : 'text-slate-400 hover:text-slate-200 hover:bg-[#21211f]'
            ]"
          >
            <span>🧪</span> Mixing Bay (POS)
          </button>

          <button 
            type="button"
            @click="currentView = 'catalog'"
            :class="[
              'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-bold tracking-wide transition-all cursor-pointer text-left',
              currentView === 'catalog' ? 'bg-[#2a2a27] text-white' : 'text-slate-400 hover:text-slate-200 hover:bg-[#21211f]'
            ]"
          >
            <span>📦</span> Stock & Glassware
          </button>

          <button 
            type="button"
            @click="currentView = 'dashboard'"
            :class="[
              'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-bold tracking-wide transition-all cursor-pointer text-left',
              currentView === 'dashboard' ? 'bg-[#2a2a27] text-white' : 'text-slate-400 hover:text-slate-200 hover:bg-[#21211f]'
            ]"
          >
            <span>📜</span> Ledgers & Reports
          </button>
        </nav>
      </div>

      <div class="border-t border-[#2b2b28] pt-4 px-2 flex items-center gap-3">
        <div class="w-7 h-7 rounded-full bg-[#2a2a27] border border-[#3d3d39] flex items-center justify-center text-xs font-bold text-white">
          A
        </div>
        <div class="text-left">
          <p class="text-xs font-bold text-white leading-none">Admin Lab</p>
          <span class="text-[10px] text-slate-500 font-medium">Cashier Mode</span>
        </div>
      </div>
    </aside>

    <main class="flex-1 overflow-y-auto h-full bg-[#161615]">
      <KeepAlive>
        <component :is="currentView === 'pos' ? PosView : currentView === 'catalog' ? CatalogView : DashboardView" />
      </KeepAlive>
    </main>

  </div>
</template>