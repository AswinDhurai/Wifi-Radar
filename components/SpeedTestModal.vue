<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    @click.self="closeModal"
  >
    <div
      class="tel-card bg-[#111827] border-[#374151] overflow-y-auto shadow-2xl w-[95vw] max-w-6xl max-h-[92vh]"
    >
      <!-- Header -->
      <div class="px-6 py-4 border-b border-[#1F2937] flex items-center justify-between sticky top-0 bg-[#111827]/95 backdrop-blur z-10">
        <div class="flex items-center gap-2.5">
          <svg
            class="w-4 h-4"
            :class="isRunning ? 'text-[#06B6D4] animate-pulse' : 'text-[#10B981]'"
            fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          <h3 class="text-base font-semibold text-[#F9FAFB]">Internet Speed Test</h3>
          <span v-if="phase === 'done'" class="tel-badge font-mono">Ping: {{ pingMs }} ms</span>
        </div>
        <div class="flex items-center gap-2.5">
          <button
            @click="startTest"
            :disabled="isRunning"
            class="tel-btn tel-btn-primary"
          >
            {{ isRunning ? 'Testing...' : phase === 'done' ? 'Run Again' : 'Start Test' }}
          </button>
          <button
            @click="closeModal"
            class="w-8 h-8 rounded-md border border-[#374151] bg-[#161F30] hover:bg-[#1F2937] text-[#9CA3AF] flex items-center justify-center transition-colors"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <div class="p-6 space-y-6">
        <!-- Active Single Speedometer (removed; always using expanded dual speedometers) -->

        <!-- Dual Speedometers (always shown in expanded mode) -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <!-- Download Speedometer -->
          <div class="bg-[#161F30] border border-[#1F2937] rounded-xl p-5 flex flex-col items-center">
            <div class="text-xs font-mono uppercase tracking-wider text-[#10B981] mb-2">Download Speed</div>
            <div class="relative w-56 h-32">
              <svg viewBox="0 0 200 115" class="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="dl-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#06B6D4" />
                    <stop offset="60%" stop-color="#10B981" />
                    <stop offset="100%" stop-color="#34D399" />
                  </linearGradient>
                </defs>
                <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#1F2937" stroke-width="14" stroke-linecap="round" />
                <path
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  stroke="url(#dl-arc-grad)"
                  stroke-width="14"
                  stroke-linecap="round"
                  :stroke-dasharray="ARC_LENGTH"
                  :stroke-dashoffset="dlDashOffset"
                />
                <g :transform="`rotate(${dlNeedleAngle} 100 100)`">
                  <line x1="100" y1="100" x2="100" y2="30" stroke="#F9FAFB" stroke-width="2.5" stroke-linecap="round" />
                  <circle cx="100" cy="100" r="5" fill="#10B981" stroke="#0B0F17" stroke-width="2" />
                </g>
                <text x="12" y="114" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">0</text>
                <text x="32" y="52" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">10</text>
                <text x="93" y="14" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">50</text>
                <text x="150" y="52" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">250</text>
                <text x="170" y="114" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">1000</text>
              </svg>
            </div>
            <div class="text-center mt-2">
              <div class="text-3xl font-bold font-mono text-[#F9FAFB]">{{ downloadMbps.toFixed(2) }}</div>
              <div class="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">Mbps Download</div>
            </div>
          </div>

          <!-- Upload Speedometer -->
          <div class="bg-[#161F30] border border-[#1F2937] rounded-xl p-5 flex flex-col items-center">
            <div class="text-xs font-mono uppercase tracking-wider text-[#06B6D4] mb-2">Upload Speed</div>
            <div class="relative w-56 h-32">
              <svg viewBox="0 0 200 115" class="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="ul-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#6366F1" />
                    <stop offset="55%" stop-color="#06B6D4" />
                    <stop offset="100%" stop-color="#22D3EE" />
                  </linearGradient>
                </defs>
                <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#1F2937" stroke-width="14" stroke-linecap="round" />
                <path
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  stroke="url(#ul-arc-grad)"
                  stroke-width="14"
                  stroke-linecap="round"
                  :stroke-dasharray="ARC_LENGTH"
                  :stroke-dashoffset="ulDashOffset"
                />
                <g :transform="`rotate(${ulNeedleAngle} 100 100)`">
                  <line x1="100" y1="100" x2="100" y2="30" stroke="#F9FAFB" stroke-width="2.5" stroke-linecap="round" />
                  <circle cx="100" cy="100" r="5" fill="#06B6D4" stroke="#0B0F17" stroke-width="2" />
                </g>
                <text x="12" y="114" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">0</text>
                <text x="32" y="52" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">10</text>
                <text x="93" y="14" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">50</text>
                <text x="150" y="52" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">250</text>
                <text x="170" y="114" fill="#6B7280" font-size="8" font-family="JetBrains Mono, monospace">1000</text>
              </svg>
            </div>
            <div class="text-center mt-2">
              <div class="text-3xl font-bold font-mono text-[#F9FAFB]">{{ uploadMbps.toFixed(2) }}</div>
              <div class="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">Mbps Upload</div>
            </div>
          </div>
        </div>

        <!-- Activity Performance Scores (0 and disabled until test completes) -->
        <div class="space-y-3 transition-opacity duration-300" :class="phase === 'done' ? 'opacity-100' : 'opacity-45 pointer-events-none select-none'">
          <div class="text-xs font-mono uppercase tracking-wider text-[#9CA3AF]">
            Activity Performance Scores
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              v-for="(act, idx) in activityScores"
              :key="act.name"
              @mousemove="onCardMove($event, idx)"
              @mouseleave="onCardLeave(idx)"
              class="relative overflow-hidden rounded-xl p-5 border transition-transform duration-150 ease-out will-change-transform"
              :style="{
                background: act.bgTint,
                borderColor: act.borderTint,
                transform: cardTilts[idx]?.transform || 'perspective(900px) rotateX(0deg) rotateY(0deg)'
              }"
            >
              <!-- Cursor-tracking brushed-metal specular sheen & edge glare -->
              <div
                class="pointer-events-none absolute inset-0 transition-opacity duration-200"
                :style="{
                  opacity: cardTilts[idx]?.active ? 1 : 0,
                  background: `radial-gradient(280px circle at ${cardTilts[idx]?.x ?? 50}% ${cardTilts[idx]?.y ?? 50}%, ${act.glowStrong}, ${act.glowSoft} 40%, transparent 70%)`
                }"
              />
              <div
                class="pointer-events-none absolute inset-0 rounded-xl transition-opacity duration-200"
                :style="{
                  opacity: cardTilts[idx]?.active ? 0.85 : 0,
                  boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.22), inset 0 -1px 0 0 rgba(0,0,0,0.4)'
                }"
              />
              <div class="relative z-10 space-y-3">
                <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                  <div
                    class="w-10 h-10 rounded-lg flex items-center justify-center border flex-shrink-0"
                    :style="{
                      background: `${act.accent}20`,
                      borderColor: `${act.accent}50`,
                      color: act.accent
                    }"
                  >
                    <!-- Browsing Globe Icon -->
                    <svg v-if="act.name === 'Browsing'" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                    </svg>
                    <!-- Streaming Play Icon -->
                    <svg v-else-if="act.name === 'Streaming'" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <!-- Gaming Controller Icon -->
                    <svg v-else class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M6 12h4m-2-2v4m7-3h.01M17 13h.01M7.5 6h9A4.5 4.5 0 0121 10.5v2.25a4.25 4.25 0 01-7.25 3.01l-1.03-1.03a1 1 0 00-1.44 0l-1.03 1.03A4.25 4.25 0 013 12.75V10.5A4.5 4.5 0 017.5 6z" />
                    </svg>
                  </div>
                  <div>
                    <div class="text-sm font-bold text-[#F9FAFB]">{{ act.name }}</div>
                    <div class="text-xs font-semibold" :style="{ color: act.scoreColor }">{{ act.rating }}</div>
                  </div>
                </div>
                <div class="text-lg font-bold font-mono" :style="{ color: act.scoreColor }">
                  {{ act.score }}<span class="text-xs text-[#6B7280]">/100</span>
                </div>
              </div>

              <div class="w-full h-2 rounded-full bg-[#0B0F17] overflow-hidden">
                <div
                  class="h-full rounded-full transition-all duration-700"
                  :style="{ width: act.score + '%', background: act.scoreColor }"
                />
              </div>

              <p class="text-xs text-[#9CA3AF] leading-relaxed">
                {{ act.subtitle }}
              </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Speed Test History (scrollable even while testing, with Table/Chart toggle) -->
        <div v-if="speedHistory.length > 0" class="space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="text-xs font-mono uppercase tracking-wider text-[#9CA3AF]">
              Recent Speed Test History
            </div>
            <div class="inline-flex rounded-lg bg-[#0B0F17] border border-[#1F2937] p-0.5 text-[11px] font-mono">
              <button
                @click="historyView = 'table'"
                class="px-2.5 py-1 rounded-md transition-colors"
                :class="historyView === 'table' ? 'bg-[#161F30] text-[#06B6D4]' : 'text-[#9CA3AF] hover:text-[#F9FAFB]'"
              >
                Table
              </button>
              <button
                @click="historyView = 'chart'"
                class="px-2.5 py-1 rounded-md transition-colors"
                :class="historyView === 'chart' ? 'bg-[#161F30] text-[#06B6D4]' : 'text-[#9CA3AF] hover:text-[#F9FAFB]'"
              >
                Chart
              </button>
            </div>
          </div>

          <!-- Table View -->
          <div v-if="historyView === 'table'" class="border border-[#1F2937] rounded-xl overflow-hidden bg-[#0B0F17] max-h-48 overflow-y-auto">
            <table class="w-full text-left text-xs font-mono">
              <thead class="bg-[#161F30] text-[#9CA3AF] border-b border-[#1F2937]">
                <tr>
                  <th class="px-4 py-2.5">Time</th>
                  <th class="px-4 py-2.5">Download</th>
                  <th class="px-4 py-2.5">Upload</th>
                  <th class="px-4 py-2.5">Ping</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#1F2937]">
                <tr v-for="(item, idx) in speedHistory" :key="idx" class="hover:bg-[#161F30]/50">
                  <td class="px-4 py-2 text-[#9CA3AF]">{{ new Date(item.timestamp).toLocaleTimeString() }}</td>
                  <td class="px-4 py-2 text-[#10B981] font-semibold">{{ item.downloadMbps.toFixed(2) }} Mbps</td>
                  <td class="px-4 py-2 text-[#06B6D4] font-semibold">{{ item.uploadMbps.toFixed(2) }} Mbps</td>
                  <td class="px-4 py-2 text-[#F59E0B]">{{ item.pingMs }} ms</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Chart View -->
          <div v-else class="border border-[#1F2937] rounded-xl bg-[#0B0F17] p-4">
            <div class="flex items-center justify-end gap-4 text-[11px] font-mono mb-2">
              <span class="flex items-center gap-1.5 text-[#10B981]">
                <span class="w-2.5 h-2.5 rounded-sm bg-[#10B981]" /> Download (Mbps)
              </span>
              <span class="flex items-center gap-1.5 text-[#06B6D4]">
                <span class="w-2.5 h-2.5 rounded-sm bg-[#06B6D4]" /> Upload (Mbps)
              </span>
            </div>
            <div class="grid gap-2 items-end h-32 pt-2" :style="{ gridTemplateColumns: `repeat(${chartItems.length}, minmax(0, 1fr))` }">
              <div
                v-for="(item, idx) in chartItems"
                :key="idx"
                class="flex flex-col items-center h-full justify-end gap-1"
              >
                <div class="flex items-end gap-1 w-full justify-center flex-1">
                  <div
                    class="w-3 rounded-t bg-[#10B981] transition-all duration-500"
                    :style="{ height: `${Math.max(6, (item.downloadMbps / maxHistoryMbps) * 100)}%` }"
                    :title="`Down: ${item.downloadMbps.toFixed(2)} Mbps`"
                  />
                  <div
                    class="w-3 rounded-t bg-[#06B6D4] transition-all duration-500"
                    :style="{ height: `${Math.max(6, (item.uploadMbps / maxHistoryMbps) * 100)}%` }"
                    :title="`Up: ${item.uploadMbps.toFixed(2)} Mbps`"
                  />
                </div>
                <div class="text-[10px] font-mono text-[#6B7280] truncate max-w-full">
                  {{ new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="errorMsg" class="text-xs font-mono text-[#EF4444]">
          {{ errorMsg }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits(['close'])

const ARC_LENGTH = Math.PI * 80 // ~251.33
const HISTORY_KEY = 'wifi-radar-speed-history'

type Phase = 'idle' | 'ping' | 'download' | 'upload' | 'done' | 'error'

interface SpeedHistoryItem {
  timestamp: number
  downloadMbps: number
  uploadMbps: number
  pingMs: number
}

const phase = ref<Phase>('idle')
const pingMs = ref(0)
const downloadMbps = ref(0)
const uploadMbps = ref(0)
const errorMsg = ref('')
const speedHistory = ref<SpeedHistoryItem[]>([])
const historyView = ref<'table' | 'chart'>('table')

const chartItems = computed(() => [...speedHistory.value].reverse())
const maxHistoryMbps = computed(() =>
  Math.max(10, ...speedHistory.value.flatMap(i => [i.downloadMbps, i.uploadMbps]))
)

const visualDlMbps = ref(0)
const visualUlMbps = ref(0)
let rafId: number | null = null
let eventSource: EventSource | null = null

const cardTilts = ref<Record<number, { transform: string; x: number; y: number; active: boolean }>>({})

function onCardMove(e: MouseEvent, idx: number) {
  const el = e.currentTarget as HTMLElement | null
  if (!el) return
  const rect = el.getBoundingClientRect()
  const px = (e.clientX - rect.left) / rect.width
  const py = (e.clientY - rect.top) / rect.height
  const rotateY = (px - 0.5) * 14
  const rotateX = (0.5 - py) * 14

  cardTilts.value[idx] = {
    transform: `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`,
    x: Math.round(px * 100),
    y: Math.round(py * 100),
    active: true,
  }
}

function onCardLeave(idx: number) {
  cardTilts.value[idx] = {
    transform: 'perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
    x: 50,
    y: 50,
    active: false,
  }
}

const isRunning = computed(() =>
  phase.value === 'ping' || phase.value === 'download' || phase.value === 'upload'
)

const displayMbps = computed(() => visualMbps.value.toFixed(1))

const statusLabel = computed(() => {
  switch (phase.value) {
    case 'ping': return 'Pinging Server...'
    case 'download': return 'Mbps Download'
    case 'upload': return 'Mbps Upload'
    case 'error': return 'Test Failed'
    default: return 'Ready'
  }
})

function mbpsToRatio(mbps: number): number {
  if (mbps <= 0) return 0
  if (mbps <= 10) return (mbps / 10) * 0.25
  if (mbps <= 50) return 0.25 + ((mbps - 10) / 40) * 0.25
  if (mbps <= 250) return 0.5 + ((mbps - 50) / 200) * 0.25
  return Math.min(1, 0.75 + ((mbps - 250) / 750) * 0.25)
}

const normalizedRatio = computed(() => mbpsToRatio(visualMbps.value))
const arcDashOffset = computed(() => ARC_LENGTH * (1 - normalizedRatio.value))
const needleAngle = computed(() => -90 + normalizedRatio.value * 180)
const gaugeColor = computed(() => {
  if (phase.value === 'upload') return '#06B6D4'
  if (visualMbps.value >= 25) return '#10B981'
  if (visualMbps.value >= 5) return '#06B6D4'
  return '#F59E0B'
})

const dlRatio = computed(() => mbpsToRatio(visualDlMbps.value))
const dlDashOffset = computed(() => ARC_LENGTH * (1 - dlRatio.value))
const dlNeedleAngle = computed(() => -90 + dlRatio.value * 180)

const ulRatio = computed(() => mbpsToRatio(visualUlMbps.value))
const ulDashOffset = computed(() => ARC_LENGTH * (1 - ulRatio.value))
const ulNeedleAngle = computed(() => -90 + ulRatio.value * 180)

function scoreMeta(score: number) {
  if (score >= 85) return { rating: 'Excellent', scoreColor: '#10B981' }
  if (score >= 65) return { rating: 'Good', scoreColor: '#06B6D4' }
  if (score >= 40) return { rating: 'Fair', scoreColor: '#F59E0B' }
  return { rating: 'Poor', scoreColor: '#EF4444' }
}

const activityScores = computed(() => {
  if (phase.value !== 'done') {
    return [
      {
        name: 'Browsing',
        score: 0,
        rating: 'Pending',
        scoreColor: '#6B7280',
        accent: '#06B6D4',
        bgTint: 'rgba(6, 182, 212, 0.04)',
        borderTint: 'rgba(6, 182, 212, 0.2)',
        glowStrong: 'rgba(6, 182, 212, 0.24)',
        glowSoft: 'rgba(6, 182, 212, 0.06)',
        subtitle: 'Driven by download speed & ping: higher Mbps loads pages faster, while lower ping speeds up DNS & server handshakes.',
      },
      {
        name: 'Streaming',
        score: 0,
        rating: 'Pending',
        scoreColor: '#6B7280',
        accent: '#10B981',
        bgTint: 'rgba(16, 185, 129, 0.04)',
        borderTint: 'rgba(16, 185, 129, 0.2)',
        glowStrong: 'rgba(16, 185, 129, 0.24)',
        glowSoft: 'rgba(16, 185, 129, 0.06)',
        subtitle: 'Driven by download bandwidth: 5+ Mbps supports HD video, while 25+ Mbps prevents buffering during 4K streams.',
      },
      {
        name: 'Gaming',
        score: 0,
        rating: 'Pending',
        scoreColor: '#6B7280',
        accent: '#F59E0B',
        bgTint: 'rgba(245, 158, 11, 0.04)',
        borderTint: 'rgba(245, 158, 11, 0.2)',
        glowStrong: 'rgba(245, 158, 11, 0.24)',
        glowSoft: 'rgba(245, 158, 11, 0.06)',
        subtitle: 'Driven by ping & upload speed: <60 ms ping keeps inputs responsive, and steady upload prevents packet-loss lag.',
      },
    ]
  }

  const dl = downloadMbps.value
  const ul = uploadMbps.value
  const ping = pingMs.value || 100

  const browsingRaw = Math.min(100, Math.round((Math.min(dl, 25) / 25) * 70 + (ping <= 80 ? 30 : ping <= 150 ? 20 : 10)))
  const streamingRaw = Math.min(100, Math.round((Math.min(dl, 35) / 35) * 85 + (ul >= 2 ? 15 : 5)))
  const pingScore = ping <= 30 ? 75 : ping <= 60 ? 60 : ping <= 100 ? 45 : ping <= 150 ? 30 : 15
  const gamingRaw = Math.min(100, Math.round(pingScore + (ul >= 5 ? 25 : ul >= 2 ? 15 : 5)))

  return [
    {
      name: 'Browsing',
      score: browsingRaw,
      accent: '#06B6D4',
      bgTint: 'rgba(6, 182, 212, 0.06)',
      borderTint: 'rgba(6, 182, 212, 0.25)',
      glowStrong: 'rgba(6, 182, 212, 0.26)',
      glowSoft: 'rgba(6, 182, 212, 0.07)',
      subtitle: 'Driven by download speed & ping: higher Mbps loads pages faster, while lower ping speeds up DNS & server handshakes.',
      ...scoreMeta(browsingRaw),
    },
    {
      name: 'Streaming',
      score: streamingRaw,
      accent: '#10B981',
      bgTint: 'rgba(16, 185, 129, 0.06)',
      borderTint: 'rgba(16, 185, 129, 0.25)',
      glowStrong: 'rgba(16, 185, 129, 0.26)',
      glowSoft: 'rgba(16, 185, 129, 0.07)',
      subtitle: 'Driven by download bandwidth: 5+ Mbps supports HD video, while 25+ Mbps prevents buffering during 4K streams.',
      ...scoreMeta(streamingRaw),
    },
    {
      name: 'Gaming',
      score: gamingRaw,
      accent: '#F59E0B',
      bgTint: 'rgba(245, 158, 11, 0.06)',
      borderTint: 'rgba(245, 158, 11, 0.25)',
      glowStrong: 'rgba(245, 158, 11, 0.26)',
      glowSoft: 'rgba(245, 158, 11, 0.07)',
      subtitle: 'Driven by ping & upload speed: <60 ms ping keeps inputs responsive, and steady upload prevents packet-loss lag.',
      ...scoreMeta(gamingRaw),
    },
  ]
})

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (raw) speedHistory.value = JSON.parse(raw)
  } catch {
    speedHistory.value = []
  }
}

function saveHistory(entry: SpeedHistoryItem) {
  speedHistory.value = [entry, ...speedHistory.value].slice(0, 10)
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(speedHistory.value))
  } catch {
    // ignore storage errors
  }
}

function tickAnimation() {
  visualDlMbps.value += (downloadMbps.value - visualDlMbps.value) * 0.16
  visualUlMbps.value += (uploadMbps.value - visualUlMbps.value) * 0.16
  rafId = requestAnimationFrame(tickAnimation)
}

function startTest() {
  if (isRunning.value) return
  stopStream()

  phase.value = 'ping'
  pingMs.value = 0
  downloadMbps.value = 0
  uploadMbps.value = 0
  visualDlMbps.value = 0
  visualUlMbps.value = 0
  errorMsg.value = ''

  if (!rafId) {
    rafId = requestAnimationFrame(tickAnimation)
  }

  eventSource = new EventSource('/api/wifi/speedtest')
  eventSource.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data)
      phase.value = data.phase
      if (typeof data.pingMs === 'number') pingMs.value = data.pingMs
      if (typeof data.downloadMbps === 'number') downloadMbps.value = data.downloadMbps
      if (typeof data.uploadMbps === 'number') uploadMbps.value = data.uploadMbps

      if (data.phase === 'download') {
        targetMbps = data.downloadMbps
      } else if (data.phase === 'upload') {
        targetMbps = data.uploadMbps
      } else if (data.phase === 'done') {
        targetMbps = data.downloadMbps
        saveHistory({
          timestamp: Date.now(),
          downloadMbps: data.downloadMbps,
          uploadMbps: data.uploadMbps,
          pingMs: data.pingMs,
        })
        stopStream()
      } else if (data.phase === 'error') {
        errorMsg.value = data.message || 'Speed test failed'
        targetMbps = 0
        stopStream()
      }
    } catch {
      // ignore malformed SSE chunk
    }
  }

  eventSource.onerror = () => {
    if (isRunning.value) {
      phase.value = 'error'
      errorMsg.value = 'Connection lost during speed test'
    }
    stopStream()
  }
}

function stopStream() {
  if (eventSource) {
    eventSource.close()
    eventSource = null
  }
}

function closeModal() {
  stopStream()
  emit('close')
}

onMounted(() => {
  loadHistory()
})

watch(() => props.open, (isOpen) => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = isOpen ? 'hidden' : ''
  }
  if (!isOpen) {
    stopStream()
  }
})

onUnmounted(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
  stopStream()
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
})
</script>
