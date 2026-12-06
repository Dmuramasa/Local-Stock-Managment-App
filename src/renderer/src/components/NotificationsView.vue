<script setup>
import { ref, onMounted, onActivated } from 'vue'
import { useI18n } from 'vue-i18n'
import { AlertTriangle, Check, ClipboardList, PartyPopper, Siren } from 'lucide-vue-next'

const { t } = useI18n()

const notifications = ref([])
const activeTab = ref('unread') // 'unread' or 'all'
const isLoading = ref(false)

const fetchNotifications = async () => {
  isLoading.value = true
  try {
    const includeRead = activeTab.value === 'all'
    const response = await window.api.getNotifications(includeRead)
    if (response.success) {
      notifications.value = response.data
    }
  } catch (error) {
    console.error('Failed to load notifications:', error)
  } finally {
    isLoading.value = false
  }
}

const markAsRead = async (id) => {
  try {
    const response = await window.api.readNotification(id)
    if (response.success) {
      if (activeTab.value === 'unread') {
        notifications.value = notifications.value.filter((n) => n.id !== id)
      } else {
        const found = notifications.value.find((n) => n.id === id)
        if (found) found.isRead = true
      }
    }
  } catch (error) {
    console.error('Failed to mark notification as read:', error)
  }
}

const clearAll = async () => {
  if (notifications.value.length === 0) return
  try {
    const response = await window.api.readAllNotifications()
    if (response.success) {
      if (activeTab.value === 'unread') {
        notifications.value = []
      } else {
        notifications.value.forEach((n) => (n.isRead = true))
      }
    }
  } catch (error) {
    console.error('Failed to clear notifications:', error)
  }
}

const deleteNotification = async (id) => {
  try {
    const response = await window.api.deleteNotification(id)
    if (response.success) {
      notifications.value = notifications.value.filter((n) => n.id !== id)
    }
  } catch (error) {
    console.error('Failed to delete notification:', error)
  }
}

const setTab = (tabName) => {
  activeTab.value = tabName
  fetchNotifications()
}

const formatDate = (dateString) => {
  const date = new Date(dateString)
  return date.toLocaleString([], {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit'
  })
}

// Hook into both lifecycles so it loads safely across layouts
onMounted(() => {
  fetchNotifications()
})

onActivated(() => {
  fetchNotifications()
})
</script>

<template>
  <div class="catalog-container notifications-view">
    <header class="catalog-header">
      <div>
        <h1 class="header-title">{{ t('notifications.pageTitle', 'Stock Alerts Center') }}</h1>
        <p class="header-subtitle">
          {{
            t(
              'notifications.pageSubtitle',
              'Track low and out-of-stock inventory components in real time.'
            )
          }}
        </p>
      </div>

      <button
        v-if="activeTab === 'unread' && notifications.length > 0"
        type="button"
        class="btn btn-action-add"
        @click="clearAll"
      >
        <Check :size="16" aria-hidden="true" />
        {{ t('notifications.markAll', 'Mark All as Read') }}
      </button>
    </header>

    <div class="catalog-workspace">
      <div class="toolbar-card">
        <div class="filters-group">
          <button
            :class="['tab-navigation-btn', activeTab === 'unread' ? 'active' : '']"
            @click="setTab('unread')"
          >
            <AlertTriangle :size="16" aria-hidden="true" />
            {{ t('notifications.tabs.unread', 'Unread Warnings') }}
          </button>
          <button
            :class="['tab-navigation-btn', activeTab === 'all' ? 'active' : '']"
            @click="setTab('all')"
          >
            <ClipboardList :size="16" aria-hidden="true" />
            {{ t('notifications.tabs.all', 'All History Log') }}
          </button>
        </div>
      </div>

      <section class="table-card">
        <h3 class="card-title">{{ t('notifications.tableTitle', 'System Status Logs') }}</h3>

        <div class="table-scroll-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ t('notifications.status', 'Status') }}</th>
                <th>{{ t('notifications.alertMessage', 'Alert Message') }}</th>
                <th>{{ t('notifications.loggedAt', 'Timestamp') }}</th>
                <th class="text-right">{{ t('glassware.actions', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="isLoading">
                <td colspan="4" class="empty-table-state">
                  {{ t('notifications.loading', 'Loading active alert streams...') }}
                </td>
              </tr>

              <tr v-else-if="notifications.length === 0">
                <td colspan="4" class="empty-table-state">
                  <PartyPopper :size="22" class="empty-state-icon" aria-hidden="true" />
                  {{
                    t(
                      'notifications.emptySubtitle',
                      'No inventory items are currently running critically low on stock.'
                    )
                  }}
                </td>
              </tr>

              <tr
                v-else
                v-for="n in notifications"
                :key="n.id"
                class="table-row"
                :class="{ 'read-opacity-dim': n.isRead }"
              >
                <td>
                  <span
                    v-if="n.message.includes('CRITICAL')"
                    class="badge-status-marker critical-badge"
                  >
                    <Siren :size="14" aria-hidden="true" />
                    {{ t('notifications.critical', 'CRITICAL') }}
                  </span>
                  <span v-else class="badge-status-marker warning-badge">
                    <AlertTriangle :size="14" aria-hidden="true" />
                    {{ t('notifications.warning', 'LOW STOCK') }}
                  </span>
                </td>

                <td class="font-bold text-highlight message-text-wrap">
                  {{ n.message }}
                </td>

                <td class="font-mono text-muted">
                  {{ formatDate(n.createdAt) }}
                </td>

                <td class="text-right actions-column">
                  <button
                    v-if="!n.isRead"
                    type="button"
                    class="action-btn edit"
                    title="Mark as Read"
                    @click="markAsRead(n.id)"
                  >
                    <Check :size="14" aria-hidden="true" />
                    {{ t('common.read', 'Read') }}
                  </button>
                  <button
                    type="button"
                    class="action-btn delete"
                    title="Delete Permanently"
                    @click="deleteNotification(n.id)"
                  >
                    {{ t('common.delete', 'Delete') }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* Exact Style Variables and Theme Inherited from GlasswareView */
.catalog-container {
  --bg-dark: #0f0f11;
  --bg-card: #18181c;
  --bg-input: #222227;
  --border-subtle: #2d2d34;
  --text-primary: #f4f4f7;
  --text-muted: #8e8e9b;
  --color-accent: #34d399;
  --color-danger: #f43f5e;
  --color-interactive: #e4e4e7;

  font-family: system-ui, sans-serif;
  background-color: var(--bg-dark);
  color: var(--text-primary);
  min-height: 100vh;
  padding: 32px 24px;
  box-sizing: border-box;
}

.catalog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: 20px;
  margin-bottom: 28px;
}

.header-title {
  font-size: 1.6rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0;
}
.header-subtitle {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin: 4px 0 0 0;
}
.catalog-workspace {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Filter Container layout matches */
.toolbar-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: 12px 20px;
  display: flex;
  align-items: center;
}

.filters-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Custom Tab Buttons designed to styled context blocks */
.tab-navigation-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: transparent;
  border: 1px solid transparent;
  color: var(--text-muted);
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.tab-navigation-btn:hover {
  background-color: var(--bg-input);
  color: var(--text-primary);
}
.tab-navigation-btn.active {
  background-color: var(--bg-input);
  border-color: var(--border-subtle);
  color: var(--color-accent);
}

/* Structural Master Table Components */
.table-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
}
.card-title {
  margin: 0 0 22px 0;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}
.btn-action-add {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: #222227;
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s;
}
.btn-action-add:hover {
  background-color: var(--border-subtle);
}

.table-scroll-wrapper {
  overflow-x: auto;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
  text-align: left;
}
.data-table th {
  color: var(--text-muted);
  font-size: 0.7rem;
  text-transform: uppercase;
  font-weight: 700;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-subtle);
}
.table-row {
  border-bottom: 1px solid #202025;
}
.table-row td {
  padding: 16px 0;
  vertical-align: middle;
}

/* Read Notification Dimming matching transparency metrics */
.read-opacity-dim {
  opacity: 0.4;
}

/* Alert Urgency Level Badges */
.badge-status-marker {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.warning-badge {
  background-color: rgba(245, 158, 11, 0.1);
  color: #f59e0b;
  border: 1px solid rgba(245, 158, 11, 0.2);
}
.critical-badge {
  background-color: rgba(244, 63, 94, 0.1);
  color: var(--color-danger);
  border: 1px solid rgba(244, 63, 94, 0.2);
}

.message-text-wrap {
  max-width: 450px;
  white-space: normal;
  word-break: break-word;
  padding-right: 16px !important;
}

/* Alignment and action buttons mapping profiles */
.actions-column {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  align-items: center;
}
.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: none;
  border: none;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
}
.action-btn.edit {
  color: #60a5fa;
}
.action-btn.edit:hover {
  background-color: rgba(96, 165, 250, 0.1);
}
.action-btn.delete {
  color: var(--color-danger);
}
.action-btn.delete:hover {
  background-color: rgba(244, 63, 94, 0.1);
}

.text-right {
  text-align: right;
}
.text-highlight {
  color: #ffffff;
}
.text-muted {
  color: var(--text-muted);
}
.empty-table-state {
  text-align: center;
  color: var(--text-muted);
  padding: 50px 0 !important;
  font-style: italic;
  font-size: 0.9rem;
}
.empty-state-icon {
  display: block;
  margin: 0 auto 10px;
  color: var(--color-accent);
}
</style>
