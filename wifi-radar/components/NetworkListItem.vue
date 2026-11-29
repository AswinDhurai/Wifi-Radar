<template>
  <div
    class="px-5 py-4 cursor-pointer transition-all duration-300 hover:bg-white/[0.02] group"
    :class="{ 'bg-neon-cyan/[0.03] border-l-2 border-l-neon-cyan': selected }"
    @click="$emit('click')"
  >
    <div class="flex items-center justify-between gap-4">
      <div class="flex items-center gap-4 min-w-0 flex-1">
        <!-- Signal indicator -->
        <div class="relative flex-shrink-0">
          <div
            class="w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300"
            :style="{ background: `${network.color}15`, border: `1px solid ${network.color}30` }"
          >
            <svg class="w-5 h-5" :style="{ color: network.color }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path v-if="signalQuality >= 75" stroke-linecap="round" stroke-linejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.858 15.355-5.858 21.213 0" />
              <path v-else-if="signalQuality >= 50" stroke-linecap="round" stroke-linejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0" />
              <path v-else-if="signalQuality >= 25" stroke-linecap="round" stroke-linejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01" />
              <path v-else stroke-linecap="round" stroke-linejoin="round" d="M12 20h.01" />
            </svg>
          </div>
          <div v-if="network.connected" class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-neon-green border-2 border-void-950" />
        </div>

        <!-- Network info -->
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="font-semibold text-sm truncate" :class="network.ssid ? 'text-white' : 'text-white/40 italic'">
              {{ network.ssid || 'Hidden Network' }}
            </span>
            <span v-if="network.connected" class="text-[10px] px-1.5 py-0.5 rounded-full bg-neon-green/10 text-neon-green font-mono uppercase">
              Connected
            </span>
          </div>
          <div class="flex items-center gap-3 mt-1 text-xs text-white/30 font-mono">
            <span>{{ network.bssid }}</span>
            <span>CH {{ network.channel }}</span>
            <span class="px-1.5 py-0.5 rounded bg-white/5 text-white/40">{{ network.band }}</span>
          </div>
        </div>
      </div>

      <!-- Signal & Distance -->
      <div class="flex items-center gap-6 flex-shrink-0">
        <div class="text-right">
          <div class="text-sm font-mono font-bold" :style="{ color: network.color }">
            {{ network.distance }} m
          </div>
          <div class="text-xs text-white/30 font-mono">{{ network.signal }} dBm</div>
        </div>

        <!-- Signal bar -->
        <div class="w-20 h-1.5 rounded-full bg-white/5 overflow-hidden hidden sm:block">
          <div
            class="h-full rounded-full transition-all duration-700"
            :style="{
              width: signalQuality + '%',
              background: `linear-gradient(90deg, ${network.color}, ${network.color}80)`,
              boxShadow: `0 0 8px ${network.color}40`,
            }"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { WifiNetwork } from '~/composables/useWifiScanner'

const props = defineProps<{
  network: WifiNetwork
  selected: boolean
}>()

defineEmits(['click'])

const { getSignalQuality } = useWifiScanner()

const signalQuality = computed(() => getSignalQuality(props.network.signal))
</script>
