<template>
  <div class="tel-card p-4 bg-[#111827]/95 border-[#374151] shadow-xl">
    <div class="flex items-start justify-between mb-3">
      <div>
        <h3 class="font-semibold text-[#F9FAFB] text-sm">{{ network.ssid || 'Hidden Network' }}</h3>
        <p class="text-xs font-mono text-[#6B7280] mt-0.5">{{ network.bssid }}</p>
      </div>
      <button
        @click="$emit('close')"
        class="w-6 h-6 rounded border border-[#374151] bg-[#161F30] hover:bg-[#1F2937] text-[#9CA3AF] flex items-center justify-center transition-colors"
      >
        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>

    <div class="grid grid-cols-2 gap-2.5">
      <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-2.5">
        <div class="text-base font-bold font-mono text-[#F9FAFB]">{{ network.distance ?? '--' }} m</div>
        <div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Radial Distance</div>
      </div>
      <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-2.5">
        <div class="text-base font-bold font-mono text-[#06B6D4]">{{ network.signal !== null ? Math.round(network.signal * 10) / 10 : '--' }} dBm</div>
        <div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Filtered RSSI</div>
      </div>
      <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-2.5">
        <div class="text-xs font-semibold font-mono text-[#F9FAFB]">CH {{ network.channel ?? '--' }}</div>
        <div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Channel</div>
      </div>
      <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-2.5">
        <div class="text-xs font-semibold font-mono text-[#F9FAFB]">{{ network.band }}</div>
        <div class="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Band</div>
      </div>
    </div>

    <div class="mt-2.5 flex items-center justify-between p-2.5 bg-[#161F30] border border-[#1F2937] rounded-lg">
      <span class="text-xs text-[#9CA3AF]">Security</span>
      <span class="text-xs font-mono font-semibold" :class="network.security === 'Open' ? 'text-[#EF4444]' : 'text-[#10B981]'">
        {{ network.security }}
      </span>
    </div>

    <div v-if="network.connected" class="mt-2.5 flex items-center gap-2 p-2.5 bg-[#10B981]/10 rounded-lg border border-[#10B981]/30">
      <div class="w-2 h-2 rounded-full bg-[#10B981]" />
      <span class="text-xs text-[#10B981] font-semibold">Currently Connected</span>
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
