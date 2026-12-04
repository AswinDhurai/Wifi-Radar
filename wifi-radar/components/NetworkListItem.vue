<template>
  <div
    class="px-5 py-3.5 cursor-pointer transition-colors duration-150 hover:bg-[#161F30]"
    :class="{ 'bg-[#161F30] border-l-2 border-l-[#06B6D4]': selected }"
    @click="$emit('click')"
  >
    <div class="flex items-center justify-between gap-4">
      <div class="flex items-center gap-3.5 min-w-0 flex-1">
        <!-- Signal indicator -->
        <div class="relative flex-shrink-0">
          <div
            class="w-9 h-9 rounded-lg flex items-center justify-center border"
            :style="{
              background: `${semColor}15`,
              borderColor: `${semColor}40`
            }"
          >
            <svg class="w-4 h-4" :style="{ color: semColor }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path v-if="signalQuality >= 75" stroke-linecap="round" stroke-linejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.858 15.355-5.858 21.213 0" />
              <path v-else-if="signalQuality >= 50" stroke-linecap="round" stroke-linejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0" />
              <path v-else-if="signalQuality >= 25" stroke-linecap="round" stroke-linejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01" />
              <path v-else stroke-linecap="round" stroke-linejoin="round" d="M12 20h.01" />
            </svg>
          </div>
          <div v-if="network.connected" class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-[#111827]" />
        </div>

        <!-- Network info -->
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-semibold text-sm truncate text-[#F9FAFB]" :class="{ 'italic text-[#6B7280]': !network.ssid }">
              {{ network.ssid || 'Hidden Network' }}
            </span>
            <span v-if="network.connected" class="text-[10px] px-1.5 py-0.5 rounded bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] font-mono uppercase">
              Connected
            </span>
            <span
              class="text-[10px] px-1.5 py-0.5 rounded font-mono uppercase border"
              :class="network.confidence === 'high'
                ? 'bg-[#10B981]/15 border-[#10B981]/30 text-[#10B981]'
                : 'bg-[#F59E0B]/10 border-[#F59E0B]/30 text-[#F59E0B]'"
            >
              {{ network.confidence === 'high' ? 'Calibrated' : 'Uncalibrated' }}
            </span>
          </div>
          <div class="flex items-center gap-2.5 mt-1 text-xs text-[#6B7280] font-mono">
            <span>{{ network.bssid }}</span>
            <span>CH {{ network.channel ?? '--' }}</span>
            <span class="px-1.5 py-0.5 rounded bg-[#161F30] border border-[#1F2937] text-[#9CA3AF] text-[10px]">{{ network.band }}</span>
          </div>
        </div>
      </div>

      <!-- Signal & Distance -->
      <div class="flex items-center gap-5 flex-shrink-0">
        <div class="text-right">
          <div class="text-sm font-mono font-semibold text-[#F9FAFB]">
            {{ network.distance !== null ? `${network.distance} m` : '--' }}
          </div>
          <div class="text-xs font-mono" :style="{ color: semColor }">
            {{ network.signal !== null ? `${Math.round(network.signal * 10) / 10} dBm` : '--' }}
          </div>
        </div>

        <!-- Signal bar -->
        <div class="w-20 h-1.5 rounded-full bg-[#1F2937] overflow-hidden hidden sm:block">
          <div
            class="h-full rounded-full transition-all duration-500"
            :style="{
              width: signalQuality + '%',
              background: semColor,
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

const semColor = computed(() => {
  const s = props.network.signal
  if (s === null) return '#6B7280'
  if (s >= -60) return '#10B981'
  if (s >= -75) return '#F59E0B'
  return '#EF4444'
})
</script>
