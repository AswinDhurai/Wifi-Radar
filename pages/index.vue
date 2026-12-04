<template>
  <div class="relative z-10 pb-10">
    <!-- Header -->
    <header class="sticky top-0 z-50 border-b border-[#1F2937] bg-[#0B0F17]/95 backdrop-blur">
      <div class="max-w-[1600px] mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3.5">
          <div class="relative">
            <div class="w-9 h-9 rounded-lg bg-[#161F30] flex items-center justify-center border border-[#374151]">
              <svg class="w-4 h-4 text-[#06B6D4]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.858 15.355-5.858 21.213 0" />
              </svg>
            </div>
            <div v-if="isScanning" class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#06B6D4] animate-pulse" />
          </div>
          <div>
            <h1 class="text-base font-bold tracking-tight text-[#F9FAFB]">
              WiFi Radar
            </h1>
            <p class="text-[11px] font-mono text-[#6B7280]">Windows Native WLAN · Log-Distance Telemetry</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <!-- Help / Terminology Drawer Button -->
          <button
            @click="showHelpDrawer = true"
            class="w-8 h-8 rounded-lg bg-[#111827] border border-[#1F2937] hover:border-[#06B6D4] text-[#9CA3AF] hover:text-[#06B6D4] flex items-center justify-center transition-colors"
            title="Terminology & Units Guide"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>

          <!-- Environment Toggle -->
          <div class="inline-flex rounded-lg bg-[#111827] border border-[#1F2937] p-0.5 text-xs font-medium">
            <button
              @click="environment = 'indoor'"
              class="px-2.5 py-1 rounded-md transition-colors"
              :class="environment === 'indoor' ? 'bg-[#161F30] text-[#06B6D4]' : 'text-[#9CA3AF] hover:text-[#F9FAFB]'"
            >
              Indoor
            </button>
            <button
              @click="environment = 'outdoor'"
              class="px-2.5 py-1 rounded-md transition-colors"
              :class="environment === 'outdoor' ? 'bg-[#161F30] text-[#06B6D4]' : 'text-[#9CA3AF] hover:text-[#F9FAFB]'"
            >
              Outdoor
            </button>
          </div>

          <!-- Auto-Scan Toggle -->
          <select
            v-model.number="autoScanMs"
            class="bg-[#111827] border border-[#1F2937] rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#9CA3AF] focus:outline-none focus:border-[#06B6D4]"
          >
            <option :value="0">Auto: Off</option>
            <option :value="2000">Auto: 2s</option>
            <option :value="5000">Auto: 5s</option>
          </select>

          <div v-if="lastScan" class="tel-badge font-mono hidden sm:inline-flex">
            {{ timeAgo }}
          </div>

          <button
            @click="showSpeedModal = true"
            class="tel-btn min-w-[136px]"
          >
            <svg
              class="w-3.5 h-3.5 text-[#10B981]"
              fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Test Speed
          </button>

          <button
            @click="handleScan"
            :disabled="isScanning || autoScanMs > 0"
            class="tel-btn tel-btn-primary min-w-[148px]"
            :title="autoScanMs > 0 ? 'Disabled while Auto-Scan is active' : 'Scan Wi-Fi networks'"
          >
            <svg
              class="w-3.5 h-3.5"
              :class="{ 'animate-spin': isScanning }"
              fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            {{ isScanning ? 'Scanning...' : 'Scan Networks' }}
          </button>
        </div>
      </div>
    </header>

    <!-- Main Content -->
    <main class="max-w-[1600px] mx-auto px-6 py-6 space-y-6">
      <!-- Cloud Demo Mode Banner -->
      <div v-if="isDemoMode" class="tel-card p-3.5 border-[#06B6D4]/40 bg-[#06B6D4]/10 flex items-center justify-between gap-3">
        <span class="text-xs font-mono text-[#06B6D4]">
          Cloud Demo Mode — showing simulated Wi-Fi networks. Run locally on Windows (<code class="underline">npm run dev</code>) for live hardware scanning.
        </span>
      </div>

      <!-- Error banner -->
      <div v-if="error" class="tel-card p-3.5 border-[#EF4444]/40 bg-[#EF4444]/10 flex items-center gap-3">
        <span class="text-xs font-mono text-[#EF4444]">{{ error }}</span>
      </div>

      <!-- Stats Row -->
      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div class="tel-card p-4">
          <div class="stat-value">{{ networkStats.total }}</div>
          <div class="stat-label">Detected APs</div>
        </div>
        <div class="tel-card p-4">
          <div class="stat-value text-[#06B6D4]">{{ networkStats.avgSignal ?? '--' }}<span class="text-xs ml-1 text-[#6B7280]">dBm</span></div>
          <div class="stat-label">Avg Measured RSSI</div>
        </div>
        <div class="tel-card p-4">
          <div class="stat-value text-[#10B981]">{{ networkStats.nearest ?? '--' }}<span class="text-xs ml-1 text-[#6B7280]">m</span></div>
          <div class="stat-label">Nearest Estimated AP</div>
        </div>
        <div class="tel-card p-4">
          <div class="stat-value">{{ networkStats.farthest ?? '--' }}<span class="text-xs ml-1 text-[#6B7280]">m</span></div>
          <div class="stat-label">Farthest Estimated AP</div>
        </div>
        <div class="tel-card p-4">
          <div class="stat-value text-[#10B981]">{{ liveThroughput.downloadMbps.toFixed(2) }}<span class="text-xs ml-1 text-[#6B7280]">Mbps</span></div>
          <div class="stat-label">Live Download (1s)</div>
        </div>
        <div class="tel-card p-4">
          <div class="stat-value text-[#06B6D4]">{{ liveThroughput.uploadMbps.toFixed(2) }}<span class="text-xs ml-1 text-[#6B7280]">Mbps</span></div>
          <div class="stat-label">Live Upload (1s)</div>
        </div>
      </div>

      <!-- 3D Radar View -->
      <div class="tel-card overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[#1F2937] flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <div class="w-2 h-2 rounded-full bg-[#06B6D4]" :class="{ 'animate-pulse': isScanning }" />
            <h2 class="text-sm font-semibold text-[#F9FAFB]">Radial Network Graph</h2>
          </div>
          <div class="flex items-center gap-2">
            <span class="tel-badge font-mono">{{ nodes.length }} nodes</span>
            <span class="tel-badge font-mono">{{ edges.length }} links</span>
          </div>
        </div>
        <ClientOnly>
          <div class="relative bg-[#0B0F17]" style="height: 480px">
            <ThreeRadarView
              :networks="sortedNetworks"
              :nodes="nodes"
              :edges="edges"
              :is-scanning="isScanning"
              :selected-id="selectedNetwork?.bssid ?? null"
              @node-select="handleNodeSelect"
              @node-hover="handleNodeHover"
            />
            <!-- Overlay info -->
            <div v-if="selectedNetwork" class="absolute bottom-4 left-4 right-4 md:right-auto md:w-80">
              <NetworkDetailCard
                :network="selectedNetwork"
                @close="selectedNetwork = null"
              />
            </div>
          </div>
          <template #fallback>
            <div class="flex items-center justify-center bg-[#0B0F17]" style="height: 480px">
              <div class="text-[#6B7280] text-sm font-mono">Loading radial view...</div>
            </div>
          </template>
        </ClientOnly>
      </div>

      <!-- Network List & Signal Chart -->
      <div class="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <!-- Network List -->
        <div class="lg:col-span-3 tel-card overflow-hidden">
          <div class="px-5 py-3.5 border-b border-[#1F2937] flex items-center justify-between">
            <h2 class="text-sm font-semibold text-[#F9FAFB]">Detected Access Points</h2>
            <span class="tel-badge font-mono">{{ sortedNetworks.length }} total</span>
          </div>
          <div class="divide-y divide-[#1F2937] max-h-[460px] overflow-y-auto">
            <NetworkListItem
              v-for="network in sortedNetworks"
              :key="network.bssid"
              :network="network"
              :selected="selectedNetwork?.bssid === network.bssid"
              @click="handleNetworkClick(network)"
            />
            <div v-if="sortedNetworks.length === 0" class="p-12 text-center">
              <div class="text-[#6B7280] text-sm font-mono">
                {{ isScanning ? 'Scanning for networks...' : 'No networks detected. Click Scan Networks.' }}
              </div>
            </div>
          </div>
        </div>

        <!-- Signal Strength Chart -->
        <div class="lg:col-span-2 tel-card overflow-hidden">
          <div class="px-5 py-3.5 border-b border-[#1F2937]">
            <h2 class="text-sm font-semibold text-[#F9FAFB]">Signal Strength</h2>
          </div>
          <div class="p-5">
            <SignalChart :networks="sortedNetworks" />
          </div>
        </div>
      </div>

      <!-- Band Distribution & Distance Map -->
      <div class="tel-card overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[#1F2937]">
          <h2 class="text-sm font-semibold text-[#F9FAFB]">Band Distribution &amp; Radial Distance</h2>
        </div>
        <div class="p-5">
          <DistanceMap :networks="sortedNetworks" />
        </div>
      </div>

      <!-- Calibration & Evaluation -->
      <CalibrationPanel :networks="sortedNetworks" :environment="environment" />
    </main>

    <!-- Terminology & Units Drawer (non-blocking, 2-column adjacent layout, locks page scroll on hover) -->
    <div
      v-if="showHelpDrawer"
      @mouseenter="setBodyScrollLock(true)"
      @mouseleave="setBodyScrollLock(false)"
      class="fixed top-4 right-4 z-50 w-[92vw] max-w-2xl bg-[#111827] border border-[#374151] rounded-xl flex flex-col shadow-2xl"
    >
      <div class="px-5 py-3.5 border-b border-[#1F2937] flex items-center justify-between">
        <div>
          <h2 class="text-sm font-semibold text-[#F9FAFB]">Terminology &amp; Units Guide</h2>
          <p class="text-[11px] font-mono text-[#6B7280] mt-0.5">RF &amp; Network Metrics Reference</p>
        </div>
        <button
          @click="closeHelpDrawer"
          class="w-7 h-7 rounded-md border border-[#374151] bg-[#161F30] hover:bg-[#1F2937] text-[#9CA3AF] flex items-center justify-center transition-colors"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div class="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3.5 space-y-1">
            <div class="font-semibold text-[#06B6D4] font-mono">RSSI (dBm)</div>
            <p class="text-[#9CA3AF] leading-relaxed">Received Signal Strength Indicator in decibel-milliwatts. Values closer to 0 are stronger (-50 dBm is strong; -85 dBm is weak).</p>
          </div>
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3.5 space-y-1">
            <div class="font-semibold text-[#10B981] font-mono">SSID &amp; BSSID</div>
            <p class="text-[#9CA3AF] leading-relaxed">SSID is the Wi-Fi network name. BSSID is the unique MAC address of the specific router radio/access point.</p>
          </div>
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3.5 space-y-1">
            <div class="font-semibold text-[#F59E0B] font-mono">Radial Distance (m)</div>
            <p class="text-[#9CA3AF] leading-relaxed">Estimated distance in meters from RSSI. Radar angle is arbitrary because one Wi-Fi adapter cannot measure direction.</p>
          </div>
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3.5 space-y-1">
            <div class="font-semibold text-[#06B6D4] font-mono">Band (2.4 / 5 / 6 GHz)</div>
            <p class="text-[#9CA3AF] leading-relaxed">2.4 GHz penetrates walls better and reaches farther; 5 GHz and 6 GHz offer higher speeds at shorter range.</p>
          </div>
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3.5 space-y-1">
            <div class="font-semibold text-[#10B981] font-mono">Mbps &amp; Ping (ms)</div>
            <p class="text-[#9CA3AF] leading-relaxed">Mbps measures download/upload bandwidth. Ping (ms) is round-trip latency—lower values mean faster response.</p>
          </div>
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3.5 space-y-1">
            <div class="font-semibold text-[#F59E0B] font-mono">MAE / RMSE / MAPE</div>
            <p class="text-[#9CA3AF] leading-relaxed">Calibration error metrics comparing estimated distance against your actual measured ground-truth distance.</p>
          </div>
      </div>
    </div>

    <!-- Footer -->
    <footer class="max-w-[1600px] mx-auto px-6 pt-2">
      <div class="tel-card px-5 py-3 flex items-center justify-between text-xs text-[#6B7280] font-mono">
        <span>WiFi Radar · Calibrated Log-Distance Estimator ({{ environment }})</span>
        <span>Scans: {{ scanCount }}</span>
      </div>
    </footer>

    <SpeedTestModal :open="showSpeedModal" @close="showSpeedModal = false" />
  </div>
</template>

<script setup lang="ts">
import type { WifiNetwork } from '~/composables/useWifiScanner'

const {
  sortedNetworks,
  networkStats,
  isScanning,
  lastScan,
  scanCount,
  error,
  environment,
  scan,
} = useWifiScanner()

const isDemoMode = computed(() =>
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
)

const { nodes, edges, updateGraph, selectNode, hoverNode } = useThreeGraph()

const selectedNetwork = ref<WifiNetwork | null>(null)
const autoScanMs = ref(0)
let autoScanTimer: ReturnType<typeof setInterval> | null = null

const showSpeedModal = ref(false)
const showHelpDrawer = ref(false)

function setBodyScrollLock(locked: boolean) {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = locked ? 'hidden' : ''
  }
}

function closeHelpDrawer() {
  showHelpDrawer.value = false
  setBodyScrollLock(false)
}
const liveThroughput = ref<{ downloadMbps: number; uploadMbps: number }>({
  downloadMbps: 0,
  uploadMbps: 0,
})
let throughputTimer: ReturnType<typeof setInterval> | null = null

async function pollThroughput() {
  try {
    const res = await $fetch<{ downloadMbps: number; uploadMbps: number }>('/api/wifi/throughput')
    liveThroughput.value = {
      downloadMbps: res.downloadMbps,
      uploadMbps: res.uploadMbps,
    }
  } catch {
    // ignore transient polling errors
  }
}

watch(autoScanMs, (ms) => {
  if (autoScanTimer) {
    clearInterval(autoScanTimer)
    autoScanTimer = null
  }
  if (ms > 0) {
    autoScanTimer = setInterval(() => {
      handleScan()
    }, ms)
  }
})

watch(environment, () => {
  handleScan()
})

const timeAgo = computed(() => {
  if (!lastScan.value) return 'Never'
  const diff = Date.now() - lastScan.value
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`
  return `${Math.floor(diff / 60000)}m ago`
})

// Auto-refresh time ago display
let refreshTimer: ReturnType<typeof setInterval> | null = null

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    pollThroughput()
  }
}

onMounted(() => {
  refreshTimer = setInterval(() => {}, 1000) // triggers reactivity via computed
  throughputTimer = setInterval(pollThroughput, 1000)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  pollThroughput()
  // Auto-scan on load
  handleScan()
})

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer)
  if (autoScanTimer) clearInterval(autoScanTimer)
  if (throughputTimer) clearInterval(throughputTimer)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})

watch(sortedNetworks, (nets) => {
  updateGraph(nets)
})

async function handleScan() {
  await scan()
}

function handleNodeSelect(nodeId: string) {
  if (nodeId === 'device') {
    selectedNetwork.value = null
    return
  }
  selectedNetwork.value = sortedNetworks.value.find(n => n.bssid === nodeId) || null
}

function handleNodeHover(nodeId: string | null) {
  hoverNode(nodeId)
}

function handleNetworkClick(network: WifiNetwork) {
  selectedNetwork.value = selectedNetwork.value?.bssid === network.bssid ? null : network
  if (selectedNetwork.value) {
    selectNode(network.bssid)
  }
}
</script>
