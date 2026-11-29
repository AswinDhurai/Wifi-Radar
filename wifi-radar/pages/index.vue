<template>
  <div class="relative z-10">
    <!-- Header -->
    <header class="sticky top-0 z-50 glass-card border-b border-white/5 !rounded-none">
      <div class="max-w-[1600px] mx-auto px-6 py-4 flex items-center justify-between">
        <div class="flex items-center gap-4">
          <div class="relative">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-neon-cyan/20 to-neon-blue/20 flex items-center justify-center border border-neon-cyan/20">
              <svg class="w-5 h-5 text-neon-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.858 15.355-5.858 21.213 0" />
              </svg>
            </div>
            <div v-if="isScanning" class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-neon-green animate-pulse" />
          </div>
          <div>
            <h1 class="text-lg font-bold tracking-tight">
              <span class="gradient-text">WiFi Radar</span>
            </h1>
            <p class="text-xs text-white/30 font-mono">3D Network Scanner</p>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div v-if="lastScan" class="text-xs text-white/30 font-mono hidden sm:block">
            Last scan: {{ timeAgo }}
          </div>
          <button
            @click="handleScan"
            :disabled="isScanning"
            class="btn-primary flex items-center gap-2"
            :class="{ 'animate-glow-pulse': isScanning }"
          >
            <svg
              class="w-4 h-4 transition-transform duration-500"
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
    <main class="max-w-[1600px] mx-auto px-6 py-8 space-y-8">
      <!-- Error banner -->
      <div v-if="error" class="glass-card p-4 border-neon-red/20 flex items-center gap-3">
        <svg class="w-5 h-5 text-neon-red flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.034 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
        <span class="text-sm text-white/60">{{ error }}</span>
      </div>

      <!-- Stats Row -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 animate-fade-in">
        <div class="stat-card">
          <div class="stat-value">{{ networkStats.total }}</div>
          <div class="stat-label">Networks Found</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">{{ networkStats.avgSignal || '--' }}<span class="text-sm ml-1 text-white/40">dBm</span></div>
          <div class="stat-label">Avg Signal</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">{{ networkStats.nearest || '--' }}<span class="text-sm ml-1 text-white/40">m</span></div>
          <div class="stat-label">Nearest AP</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">{{ networkStats.farthest || '--' }}<span class="text-sm ml-1 text-white/40">m</span></div>
          <div class="stat-label">Farthest AP</div>
        </div>
      </div>

      <!-- 3D Radar View -->
      <div class="glass-card overflow-hidden animate-slide-up" style="animation-delay: 0.1s">
        <div class="p-4 border-b border-white/5 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-2 h-2 rounded-full bg-neon-cyan animate-pulse" />
            <h2 class="text-sm font-semibold text-white/70 uppercase tracking-widest">3D Network Radar</h2>
          </div>
          <div class="flex items-center gap-2 text-xs text-white/30">
            <span class="font-mono">{{ nodes.length }} nodes</span>
            <span>·</span>
            <span class="font-mono">{{ edges.length }} connections</span>
          </div>
        </div>
        <ClientOnly>
          <div class="relative" style="height: 550px">
            <ThreeRadarView
              :networks="sortedNetworks"
              :nodes="nodes"
              :edges="edges"
              :is-scanning="isScanning"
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
            <div class="flex items-center justify-center" style="height: 550px">
              <div class="text-white/20 text-sm">Loading 3D Radar...</div>
            </div>
          </template>
        </ClientOnly>
      </div>

      <!-- Network List & Signal Chart -->
      <div class="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <!-- Network List -->
        <div class="lg:col-span-3 glass-card animate-slide-up" style="animation-delay: 0.2s">
          <div class="p-4 border-b border-white/5">
            <h2 class="text-sm font-semibold text-white/70 uppercase tracking-widest">Detected Networks</h2>
          </div>
          <div class="divide-y divide-white/5 max-h-[500px] overflow-y-auto">
            <NetworkListItem
              v-for="network in sortedNetworks"
              :key="network.bssid"
              :network="network"
              :selected="selectedNetwork?.bssid === network.bssid"
              @click="handleNetworkClick(network)"
            />
            <div v-if="sortedNetworks.length === 0" class="p-12 text-center">
              <div class="text-white/20 text-sm">
                {{ isScanning ? 'Scanning for networks...' : 'No networks detected. Click Scan to begin.' }}
              </div>
            </div>
          </div>
        </div>

        <!-- Signal Strength Chart -->
        <div class="lg:col-span-2 glass-card animate-slide-up" style="animation-delay: 0.3s">
          <div class="p-4 border-b border-white/5">
            <h2 class="text-sm font-semibold text-white/70 uppercase tracking-widest">Signal Strength</h2>
          </div>
          <div class="p-4">
            <SignalChart :networks="sortedNetworks" />
          </div>
        </div>
      </div>

      <!-- Band Distribution & Distance Map -->
      <div class="glass-card animate-slide-up" style="animation-delay: 0.4s">
        <div class="p-4 border-b border-white/5">
          <h2 class="text-sm font-semibold text-white/70 uppercase tracking-widest">Band Distribution & Distance Map</h2>
        </div>
        <div class="p-6">
          <DistanceMap :networks="sortedNetworks" />
        </div>
      </div>
    </main>

    <!-- Footer -->
    <footer class="max-w-[1600px] mx-auto px-6 py-8 mt-8 border-t border-white/5">
      <div class="flex items-center justify-between text-xs text-white/20">
        <span>WiFi Radar · Inspired by <a href="https://github.com/0xbitx/DEDSEC_WI-FIDAR" target="_blank" class="text-neon-cyan/40 hover:text-neon-cyan/70 transition-colors">DEDSEC_WI-FIDAR</a></span>
        <span class="font-mono">Scans: {{ scanCount }}</span>
      </div>
    </footer>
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
  scan,
} = useWifiScanner()

const { nodes, edges, updateGraph, selectNode, hoverNode } = useThreeGraph()

const selectedNetwork = ref<WifiNetwork | null>(null)

const timeAgo = computed(() => {
  if (!lastScan.value) return 'Never'
  const diff = Date.now() - lastScan.value
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`
  return `${Math.floor(diff / 60000)}m ago`
})

// Auto-refresh time ago display
let refreshTimer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  refreshTimer = setInterval(() => {}, 1000) // triggers reactivity via computed
  // Auto-scan on load
  handleScan()
})

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer)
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
