<template>
  <div class="space-y-6">
    <!-- Band distribution -->
    <div class="grid grid-cols-3 gap-4" v-if="bandData.length > 0">
      <div
        v-for="band in bandData"
        :key="band.name"
        class="bg-white/[0.02] rounded-xl p-4 border border-white/5 text-center"
      >
        <div class="text-2xl font-bold font-mono" :style="{ color: band.color }">{{ band.count }}</div>
        <div class="text-xs text-white/40 mt-1">{{ band.name }}</div>
        <div class="mt-2 w-full h-1 rounded-full bg-white/5 overflow-hidden">
          <div
            class="h-full rounded-full transition-all duration-700"
            :style="{
              width: totalNetworks > 0 ? (band.count / totalNetworks * 100) + '%' : '0%',
              background: band.color,
            }"
          />
        </div>
      </div>
    </div>

    <!-- Distance visualization -->
    <div v-if="networks.length > 0" class="relative">
      <div class="text-xs text-white/30 font-mono mb-4 uppercase tracking-widest">Distance Map (meters)</div>

      <!-- Horizontal distance bars -->
      <div class="space-y-2">
        <div
          v-for="network in sortedByDistance"
          :key="network.bssid"
          class="flex items-center gap-3 group"
        >
          <span class="text-xs text-white/40 font-mono w-24 truncate text-right flex-shrink-0">
            {{ network.ssid || 'Hidden' }}
          </span>
          <div class="flex-1 h-6 rounded-lg bg-white/[0.02] overflow-hidden relative">
            <div
              class="h-full rounded-lg flex items-center px-2 transition-all duration-1000 ease-out"
              :style="{
                width: Math.max(8, (network.distance / maxDistance * 100)) + '%',
                background: `linear-gradient(90deg, ${network.color}30, ${network.color}10)`,
                borderRight: `2px solid ${network.color}`,
              }"
            >
              <span
                class="text-[10px] font-mono font-bold whitespace-nowrap"
                :style="{ color: network.color }"
              >
                {{ network.distance }} m
              </span>
            </div>

            <!-- Connected indicator -->
            <div v-if="network.connected" class="absolute right-2 top-1/2 -translate-y-1/2">
              <div class="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse" />
            </div>
          </div>
        </div>
      </div>

      <!-- Scale -->
      <div class="flex items-center justify-between mt-3 text-[10px] text-white/15 font-mono">
        <span>0 m</span>
        <span>{{ Math.round(maxDistance / 4) }} m</span>
        <span>{{ Math.round(maxDistance / 2) }} m</span>
        <span>{{ Math.round(maxDistance * 3 / 4) }} m</span>
        <span>{{ Math.round(maxDistance) }} m</span>
      </div>
    </div>

    <div v-else class="text-center py-8 text-white/20 text-sm">
      No networks to display
    </div>
  </div>
</template>

<script setup lang="ts">
import type { WifiNetwork } from '~/composables/useWifiScanner'

const props = defineProps<{
  networks: WifiNetwork[]
}>()

const totalNetworks = computed(() => props.networks.length)

const bandData = computed(() => {
  const bands: Record<string, { count: number; color: string }> = {
    '2.4GHz': { count: 0, color: '#00f5ff' },
    '5GHz': { count: 0, color: '#0088ff' },
    '6GHz': { count: 0, color: '#8b5cf6' },
  }
  props.networks.forEach(n => {
    if (bands[n.band]) bands[n.band].count++
  })
  return Object.entries(bands).map(([name, data]) => ({ name, ...data }))
})

const sortedByDistance = computed(() =>
  [...props.networks].sort((a, b) => a.distance - b.distance).slice(0, 15)
)

const maxDistance = computed(() => {
  if (props.networks.length === 0) return 100
  return Math.max(...props.networks.map(n => n.distance), 10)
})
</script>
