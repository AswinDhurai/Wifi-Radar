<template>
  <div class="space-y-3">
    <div v-if="networks.length === 0" class="text-center py-8 text-white/20 text-sm">
      No data to display
    </div>

    <div v-for="(network, index) in topNetworks" :key="network.bssid" class="space-y-1.5">
      <div class="flex items-center justify-between text-xs">
        <span class="text-white/60 truncate max-w-[140px]">{{ network.ssid || 'Hidden' }}</span>
        <span class="font-mono text-white/40">{{ network.signal }} dBm</span>
      </div>
      <div class="w-full h-2 rounded-full bg-white/5 overflow-hidden">
        <div
          class="h-full rounded-full transition-all duration-1000 ease-out"
          :style="{
            width: getBarWidth(network.signal) + '%',
            background: `linear-gradient(90deg, ${network.color}cc, ${network.color}60)`,
            boxShadow: `0 0 10px ${network.color}30`,
            transitionDelay: `${index * 100}ms`,
          }"
        />
      </div>
      <div class="flex items-center justify-between text-[10px] text-white/20 font-mono">
        <span>{{ network.distance }} m away</span>
        <span>{{ network.band }} · CH{{ network.channel }}</span>
      </div>
    </div>

    <div v-if="networks.length > 10" class="text-center pt-2">
      <span class="text-xs text-white/20">+{{ networks.length - 10 }} more networks</span>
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
</script>
