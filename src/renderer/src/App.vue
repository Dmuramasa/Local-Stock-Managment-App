<!-- src/renderer/src/App.vue -->
<script setup>
import { ref } from 'vue'
import PosView from './components/PosView.vue'
import DashboardView from './components/DashboardView.vue'
import OilsView from './components/OilsView.vue'
import GlasswareView from './components/GlasswareView.vue'

// Reactive state tracking the active page view row
const currentView = ref('pos')

const views = {
  pos: PosView,
  oils: OilsView,
  glassware: GlasswareView,
  dashboard: DashboardView
}
</script>

<template>
  <div class="app-layout">
    
    <!-- LEFT SIDEBAR NAVIGATION -->
    <aside class="sidebar">
      <div class="sidebar-top">
        <!-- Logo Branding -->
        <div class="brand-container">
          <h2 class="brand-title">Scent Tracker</h2>
          <span class="brand-version">v2.0 • LAB SYSTEM</span>
        </div>

        <!-- Navigation Links -->
        <nav class="nav-stack">
          <button 
            type="button"
            @click="currentView = 'pos'"
            :class="['nav-link', currentView === 'pos' ? 'active' : '']"
          >
            <span class="nav-icon">🧪</span> 
            <span class="nav-text">Mixing Bay (POS)</span>
          </button>

          <button 
            type="button"
            @click="currentView = 'oils'"
            :class="['nav-link', currentView === 'oils' ? 'active' : '']"
          >
            <span class="nav-icon">🛢️</span> 
            <span class="nav-text">Oil Vault</span>
          </button>

          <button 
            type="button"
            @click="currentView = 'glassware'"
            :class="['nav-link', currentView === 'glassware' ? 'active' : '']"
          >
            <span class="nav-icon">🍾</span> 
            <span class="nav-text">Glassware Blueprints</span>
          </button>

          <button 
            type="button"
            @click="currentView = 'dashboard'"
            :class="['nav-link', currentView === 'dashboard' ? 'active' : '']"
          >
            <span class="nav-icon">📜</span> 
            <span class="nav-text">Ledgers & Reports</span>
          </button>
        </nav>
      </div>

      <!-- User/Profile Footer Status -->
      <footer class="sidebar-footer">
        <div class="avatar">A</div>
        <div class="profile-info">
          <p class="profile-name">Admin Lab</p>
          <span class="profile-role">Cashier Mode</span>
        </div>
      </footer>
    </aside>

    <!-- MAIN VIEWPORT STAGE -->
    <main class="viewport">
      <KeepAlive>
        <component :is="views[currentView] || PosView" />
      </KeepAlive>
    </main>

  </div>
</template>

<style scoped>
.app-layout {
  --bg-sidebar: #1c1c1a;
  --bg-viewport: #121214;
  --bg-item-active: #2a2a27;
  --bg-item-hover: #21211f;
  --border-color: #2b2b28;
  --text-white: #ffffff;
  --text-light: #f3f4f6;
  --text-muted: #64748b;
  --radius-md: 8px;

  display: flex;
  height: 100vh;
  width: 100vw;
  background-color: var(--bg-viewport);
  color: var(--text-light);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  overflow: hidden;
}

/* Sidebar Container layout */
.sidebar {
  width: 260px;
  background-color: var(--bg-sidebar);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 24px 16px;
  user-select: none;
  box-sizing: border-box;
  flex-shrink: 0;
}

.sidebar-top {
  display: flex;
  flex-direction: column;
  gap: 32px;
}

/* Branding block styling */
.brand-container {
  padding: 0 8px;
}
.brand-title {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 900;
  letter-spacing: 0.15em;
  color: var(--text-white);
  text-transform: uppercase;
}
.brand-version {
  font-size: 0.65rem;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.05em;
  display: inline-block;
  margin-top: 2px;
}

/* Navigation Links layout rules */
.nav-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.nav-link {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: #94a3b8;
  background: transparent;
  border: none;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
}
.nav-link:hover {
  color: var(--text-light);
  background-color: var(--bg-item-hover);
}
.nav-link.active {
  background-color: var(--bg-item-active);
  color: var(--text-white);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.nav-icon {
  font-size: 1.05rem;
}
.nav-text {
  margin-top: 1px;
}

/* Profiles Footer configuration */
.sidebar-footer {
  border-top: 1px solid var(--border-color);
  padding-top: 16px;
  padding-left: 4px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background-color: var(--bg-item-active);
  border: 1px solid #3d3d39;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-white);
}
.profile-info {
  display: flex;
  flex-direction: column;
}
.profile-name {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-white);
}
.profile-role {
  font-size: 0.65rem;
  color: var(--text-muted);
  font-weight: 600;
}

/* Master content frame display layer */
.viewport {
  flex: 1 1 0%;
  overflow-y: auto;
  height: 100%;
  width: 100%;
  background-color: var(--bg-viewport);
}
</style>