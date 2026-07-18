<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import PosView from './components/PosView.vue'
import DashboardView from './components/DashboardView.vue'
import OilsView from './components/OilsView.vue'
import GlasswareView from './components/GlasswareView.vue'
import CategoryView from './components/CategoriesView.vue'
import NotificationsView from './components/NotificationsView.vue'
import SettingsView from './components/SettingsView.vue'

const { t, locale } = useI18n()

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
  notifications: NotificationsView,
  settings: SettingsView
}

const switchLanguage = (lang) => {
  locale.value = lang
  isLangDropdownOpen.value = false
}

const toggleLangDropdown = () => {
  isLangDropdownOpen.value = !isLangDropdownOpen.value
}

const closeDropdownOnOuterClick = (e) => {
  if (!e.target.closest('.language-switcher-dropdown')) {
    isLangDropdownOpen.value = false
  }
}

const checkNotifications = async () => {
  try {
    const response = await window.api.getNotifications(false)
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
        <!-- Integrated Venezia Parfum Brand Identity with Rounded Styling -->
        <div class="brand-container">
          <div class="brand-logo-wrapper">
            <img src="./assets/logo.png" alt="Venezia Parfum Logo" class="brand-logo-img" />
          </div>
          <div class="brand-text-block">
            <h2 class="brand-title">Venezia Parfum</h2>
            <span class="brand-version">{{ t('sidebar.version') }}</span>
          </div>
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
            @click="currentView = 'dashboard'"
            :class="['nav-link', currentView === 'dashboard' ? 'active' : '']"
          >
            <span class="nav-icon">📊</span> 
            <span class="nav-text">{{ t('sidebar.dashboard') }}</span>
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
            @click="currentView = 'settings'"
            :class="['nav-link', currentView === 'settings' ? 'active' : '']"
          >
            <span class="nav-icon">⚙️</span> 
            <span class="nav-text">Settings</span>
          </button>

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
  gap: 28px;
}

/* Updated Brand Logo Typography Matrix Styles with Rounded Modifiers */
.brand-container {
  padding: 4px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
}
.brand-logo-wrapper {
  width: 100%;
  max-width: 110px;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden;
  border-radius: 12px; /* Smooth rounded frame for the logo */
  border: 1px solid var(--border-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
  background-color: rgba(255, 255, 255, 0.03); /* Soft subtle layer */
}
.brand-logo-img {
  width: 100%;
  height: auto;
  object-fit: contain;
  border-radius: 12px; /* Clips the inner image matrix edges beautifully */
}
.brand-text-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}
.brand-title {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--text-white);
  text-transform: uppercase;
}
.brand-version {
  font-size: 0.65rem;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.05em;
  display: inline-block;
}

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

.sidebar-footer {
  border-top: 1px solid var(--border-color);
  padding-top: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.footer-nav-wrapper {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.footer-divider {
  border: 0;
  height: 1px;
  background-color: var(--border-color);
  margin: 4px 0;
  width: 100%;
}

.user-profile-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-left: 4px;
}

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
  bottom: calc(100% + 6px);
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
  color: #34d399;
}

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

.viewport {
  flex: 1 1 0%;
  overflow-y: auto;
  height: 100%;
  width: 100%;
  background-color: var(--bg-viewport);
}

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