<template>
  <div class="space-y-6">
    <!-- Band distribution -->
    <div class="grid grid-cols-3 gap-4" v-if="bandData.length > 0">
      <div
        v-for="band in bandData"
        :key="band.name"
        class="rounded-lg p-4 bg-[#161F30] border border-[#1F2937] text-center"
      >
        <div class="text-2xl font-bold font-mono text-[#F9FAFB]">{{ band.count }}</div>
        <div class="text-xs font-medium text-[#9CA3AF] mt-1">{{ band.name }}</div>
        <div class="mt-2.5 w-full h-1.5 rounded-full bg-[#1F2937] overflow-hidden">
          <div
            class="h-full bg-[#06B6D4] transition-all duration-700"
            :style="{
              width: totalNetworks > 0 ? (band.count / totalNetworks * 100) + '%' : '0%',
            }"
          />
        </div>
      </div>
    </div>

    <!-- Distance visualization -->
    <div v-if="networks.length > 0" class="relative">
      <div class="text-xs text-[#9CA3AF] font-mono mb-3 uppercase tracking-wider">Radial Distance Map (meters)</div>

      <!-- Horizontal distance bars -->
      <div class="space-y-2">
        <div
          v-for="network in sortedByDistance"
          :key="network.bssid"
          class="flex items-center gap-3"
        >
          <span class="text-xs text-[#9CA3AF] font-mono w-28 truncate text-right flex-shrink-0">
            {{ network.ssid || 'Hidden' }}
          </span>
          <div class="flex-1 h-6 rounded bg-[#161F30] border border-[#1F2937] overflow-hidden relative">
            <div
              class="h-full flex items-center px-2 transition-all duration-700 ease-out"
              :style="{
                width: Math.max(8, ((network.distance ?? 0) / maxDistance * 100)) + '%',
                background: network.connected ? 'rgba(16, 185, 129, 0.25)' : 'rgba(6, 182, 212, 0.2)',
                borderRight: `2px solid ${network.connected ? '#10B981' : '#06B6D4'}`
              }"
            >
              <span class="text-[11px] font-mono font-semibold text-[#F9FAFB] whitespace-nowrap">
                {{ network.distance ?? '--' }} m
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Scale -->
      <div class="flex items-center justify-between mt-3 text-[11px] text-[#6B7280] font-mono">
        <span>0 m</span>
        <span>{{ Math.round(maxDistance / 4) }} m</span>
        <span>{{ Math.round(maxDistance / 2) }} m</span>
        <span>{{ Math.round(maxDistance * 3 / 4) }} m</span>
        <span>{{ Math.round(maxDistance) }} m</span>
      </div>
    </div>

    <div v-else class="text-center py-8 text-[#6B7280] text-sm">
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
