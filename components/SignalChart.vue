<template>
  <div class="space-y-3.5">
    <div v-if="networks.length === 0" class="text-center py-8 text-[#6B7280] text-sm">
      No data to display
    </div>

    <div v-for="(network, index) in topNetworks" :key="network.bssid" class="space-y-1.5">
      <div class="flex items-center justify-between text-xs">
        <span class="text-[#F9FAFB] font-medium truncate max-w-[160px]">{{ network.ssid || 'Hidden' }}</span>
        <span class="font-mono text-[#9CA3AF]">{{ network.signal !== null ? Math.round(network.signal * 10) / 10 : '--' }} dBm</span>
      </div>
      <div class="w-full h-2 rounded-full bg-[#1F2937] overflow-hidden">
        <div
          class="h-full rounded-full transition-all duration-700 ease-out"
          :style="{
            width: getBarWidth(network.signal ?? -100) + '%',
            background: getBarColor(network.signal ?? -100),
            transitionDelay: `${index * 40}ms`,
          }"
        />
      </div>
      <div class="flex items-center justify-between text-[11px] text-[#6B7280] font-mono">
        <span>{{ network.distance ?? '--' }} m</span>
        <span>{{ network.band }} · CH{{ network.channel ?? '--' }}</span>
      </div>
    </div>

    <div v-if="networks.length > 10" class="text-center pt-2">
      <span class="tel-badge">+{{ networks.length - 10 }} more networks</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { WifiNetwork } from '~/composables/useWifiScanner'

const props = defineProps<{
  networks: WifiNetwork[]
}>()

const topNetworks = computed(() => props.networks.slice(0, 10))

function getBarWidth(signal: number): number {
  return Math.min(100, Math.max(5, 2 * (signal + 100)))
}

function getBarColor(signal: number): string {
  if (signal >= -60) return '#10B981'
  if (signal >= -75) return '#F59E0B'
  return '#EF4444'
}
</script>
