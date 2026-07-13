<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import PosView from './components/PosView.vue'
import DashboardView from './components/DashboardView.vue'
import OilsView from './components/OilsView.vue'
import GlasswareView from './components/GlasswareView.vue'
import CategoryView from './components/CategoriesView.vue'
import NotificationsView from './components/NotificationsView.vue'

const { t, locale } = useI18n()

// Reactive state tracking the active page view row
const currentView = ref('pos')
const hasUnreadNotifications = ref(false)
const isLangDropdownOpen = ref(false)
let pollingInterval = null

const views = {
  pos: PosView,
  oils: OilsView,
  glassware: GlasswareView,
  dashboard: DashboardView,
  categories: CategoryView,
  notifications: NotificationsView
}

const switchLanguage = (lang) => {
  locale.value = lang
  isLangDropdownOpen.value = false
}

const toggleLangDropdown = () => {
  isLangDropdownOpen.value = !isLangDropdownOpen.value
}

// Close the dropdown if clicking anywhere else on the screen
const closeDropdownOnOuterClick = (e) => {
  if (!e.target.closest('.language-switcher-dropdown')) {
    isLangDropdownOpen.value = false
  }
}

// Check database for active notifications
const checkNotifications = async () => {
  try {
    const response = await window.api.getNotifications(false) // Fetch unread only
    if (response.success) {
      hasUnreadNotifications.value = response.data.length > 0
    }
  } catch (error) {
    console.error('Error fetching notification status badge:', error)
  }
}

onMounted(() => {
  checkNotifications()
  window.addEventListener('click', closeDropdownOnOuterClick)
  // Poll database every 10 seconds to catch stock drops in real time
  pollingInterval = setInterval(checkNotifications, 10000)
})

onUnmounted(() => {
  window.removeEventListener('click', closeDropdownOnOuterClick)
  if (pollingInterval) clearInterval(pollingInterval)
})
</script>

<template>
  <div class="app-layout">
    
    <aside class="sidebar">
      <div class="sidebar-top">
        <div class="brand-container">
          <h2 class="brand-title">{{ t('sidebar.brand') }}</h2>
          <span class="brand-version">{{ t('sidebar.version') }}</span>
        </div>

        <nav class="nav-stack">
          <button 
            type="button"
            @click="currentView = 'pos'"
            :class="['nav-link', currentView === 'pos' ? 'active' : '']"
          >
            <span class="nav-icon">🧪</span> 
            <span class="nav-text">{{ t('sidebar.pos') }}</span>
          </button>

          <button 
            type="button"
            @click="currentView = 'oils'"
            :class="['nav-link', currentView === 'oils' ? 'active' : '']"
          >
            <span class="nav-icon">🛢️</span> 
            <span class="nav-text">{{ t('sidebar.oils') }}</span>
          </button>
          
          <button 
            type="button"
            @click="currentView = 'dashboard'"
            :class="['nav-link', currentView === 'dashboard' ? 'active' : '']"
          >
            <span class="nav-icon">📊</span> 
            <span class="nav-text">{{ t('sidebar.dashboard') }}</span>
          </button>

          <button 
            type="button"
            @click="currentView = 'glassware'"
            :class="['nav-link', currentView === 'glassware' ? 'active' : '']"
          >
            <span class="nav-icon">🍾</span> 
            <span class="nav-text">{{ t('sidebar.glassware') }}</span>
          </button>
          
          <button 
            type="button"
            @click="currentView = 'categories'"
            :class="['nav-link', currentView === 'categories' ? 'active' : '']"
          >
            <span class="nav-icon">🏷️</span> 
            <span class="nav-text">{{ t('sidebar.categories') }}</span>
          </button>
        </nav>
      </div>

      <footer class="sidebar-footer">
        
        <div class="language-switcher-dropdown">
          <span class="language-label">{{ t('sidebar.language') }}</span>
          <div class="dropdown-container">
            <button 
              type="button" 
              class="dropdown-trigger" 
              @click.stop="toggleLangDropdown"
            >
              <span class="lang-text-active">
                🌐 {{ locale === 'en' ? 'English' : locale === 'fr' ? 'Français' : 'العربية' }}
              </span>
              <span class="arrow-indicator" :class="{ 'rotated': isLangDropdownOpen }">▾</span>
            </button>
            
            <transition name="dropdown-slide">
              <div v-if="isLangDropdownOpen" class="dropdown-menu-list">
                <button 
                  type="button" 
                  :class="['dropdown-item', locale === 'en' ? 'active' : '']" 
                  @click="switchLanguage('en')"
                >
                  🇺🇸 English
                </button>
                <button 
                  type="button" 
                  :class="['dropdown-item', locale === 'fr' ? 'active' : '']" 
                  @click="switchLanguage('fr')"
                >
                  🇫🇷 Français
                </button>
                <button 
                  type="button" 
                  :class="['dropdown-item', locale === 'ar' ? 'active' : '']" 
                  @click="switchLanguage('ar')"
                >
                  🇩🇿 العربية
                </button>
              </div>
            </transition>
          </div>
        </div>

        <div class="footer-nav-wrapper">
          <button 
            type="button"
            @click="currentView = 'notifications'; hasUnreadNotifications = false"
            :class="['nav-link', 'notification-nav-item', currentView === 'notifications' ? 'active' : '']"
          >
            <span class="nav-icon">🔔</span> 
            <span class="nav-text">Notifications</span>
            <span v-if="hasUnreadNotifications" class="red-alert-dot"></span>
          </button>
        </div>

        <hr class="footer-divider" />

        <div class="user-profile-row">
          <div class="avatar">A</div>
          <div class="profile-info">
            <p class="profile-name">{{ t('sidebar.admin') }}</p>
            <span class="profile-role">{{ t('sidebar.cashier') }}</span>
          </div>
        </div>

      </footer>
    </aside>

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
  position: relative;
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

/* Footer layout configurations */
.sidebar-footer {
  border-top: 1px solid var(--border-color);
  padding-top: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.footer-nav-wrapper {
  width: 100%;
}

.footer-divider {
  border: 0;
  height: 1px;
  background-color: var(--border-color);
  margin: 4px 0;
  width: 100%;
}

/* User profile Row Layout */
.user-profile-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-left: 4px;
}

/* 🌐 DROPDOWN COMPONENT DESIGN MATRICES */
.language-switcher-dropdown {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0 4px;
}

.language-label {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.dropdown-container {
  position: relative;
  width: 100%;
}

.dropdown-trigger {
  width: 100%;
  background-color: var(--bg-item-hover);
  border: 1px solid var(--border-color);
  color: var(--text-light);
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: background-color 0.15s;
}

.dropdown-trigger:hover {
  background-color: var(--bg-item-active);
  border-color: #3d3d39;
}

.arrow-indicator {
  font-size: 0.7rem;
  transition: transform 0.2s ease;
  color: var(--text-muted);
}

.arrow-indicator.rotated {
  transform: rotate(180deg);
}

.dropdown-menu-list {
  position: absolute;
  bottom: calc(100% + 6px); /* Opens upwards to avoid hitting viewport limits */
  left: 0;
  right: 0;
  background-color: #18181c;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  padding: 4px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 1000;
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.4);
}

.dropdown-item {
  background: transparent;
  border: none;
  border-radius: 4px;
  color: #94a3b8;
  padding: 8px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
}

.dropdown-item:hover {
  background-color: var(--bg-item-hover);
  color: var(--text-white);
}

.dropdown-item.active {
  background-color: var(--bg-item-active);
  color: #34d399; /* Green accent matches active selections */
}

/* 🔴 RED DOT ALERT BADGE INDICATOR */
.notification-nav-item {
  display: flex;
  justify-content: flex-start;
  align-items: center;
}
.red-alert-dot {
  position: absolute;
  right: 14px;
  top: calc(50% - 4px);
  width: 8px;
  height: 8px;
  background-color: #ef4444; 
  border-radius: 50%;
  box-shadow: 0 0 0 2px var(--bg-sidebar);
}
.nav-link.active .red-alert-dot {
  box-shadow: 0 0 0 2px var(--bg-item-active);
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

/* Dropdown Animation Transitions */
.dropdown-slide-enter-active,
.dropdown-slide-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.dropdown-slide-enter-from,
.dropdown-slide-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
</style>