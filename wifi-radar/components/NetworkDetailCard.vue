<template>
  <div class="glass-card p-5 animate-fade-in border-neon-cyan/10">
    <div class="flex items-start justify-between mb-4">
      <div>
        <h3 class="font-bold text-white text-base">{{ network.ssid || 'Hidden Network' }}</h3>
        <p class="text-xs font-mono text-white/30 mt-0.5">{{ network.bssid }}</p>
      </div>
      <button @click="$emit('close')" class="text-white/20 hover:text-white/60 transition-colors p-1">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div class="bg-white/[0.02] rounded-lg p-3">
        <div class="text-lg font-bold font-mono" :style="{ color: network.color }">{{ network.distance }} m</div>
        <div class="text-[10px] uppercase tracking-widest text-white/30">Distance</div>
      </div>
      <div class="bg-white/[0.02] rounded-lg p-3">
        <div class="text-lg font-bold font-mono" :style="{ color: network.color }">{{ network.signal }} dBm</div>
        <div class="text-[10px] uppercase tracking-widest text-white/30">Signal</div>
      </div>
      <div class="bg-white/[0.02] rounded-lg p-3">
        <div class="text-sm font-semibold font-mono text-white/70">CH {{ network.channel }}</div>
        <div class="text-[10px] uppercase tracking-widest text-white/30">Channel</div>
      </div>
      <div class="bg-white/[0.02] rounded-lg p-3">
        <div class="text-sm font-semibold font-mono text-white/70">{{ network.band }}</div>
        <div class="text-[10px] uppercase tracking-widest text-white/30">Band</div>
      </div>
    </div>

    <div class="mt-3 flex items-center justify-between p-3 bg-white/[0.02] rounded-lg">
      <span class="text-xs text-white/40">Security</span>
      <span class="text-xs font-mono font-semibold" :class="network.security === 'Open' ? 'text-neon-orange' : 'text-neon-green'">
        {{ network.security }}
      </span>
    </div>

    <div v-if="network.connected" class="mt-3 flex items-center gap-2 p-3 bg-neon-green/5 rounded-lg border border-neon-green/10">
      <div class="w-2 h-2 rounded-full bg-neon-green animate-pulse" />
      <span class="text-xs text-neon-green font-semibold">Currently Connected</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { WifiNetwork } from '~/composables/useWifiScanner'

defineProps<{
  network: WifiNetwork
}>()

defineEmits(['close'])
</script>
