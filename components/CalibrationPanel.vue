<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
    <!-- Calibration Collector -->
    <div class="tel-card overflow-hidden">
      <div class="px-5 py-3.5 border-b border-[#1F2937] flex items-center justify-between">
        <div>
          <h2 class="text-sm font-semibold text-[#F9FAFB]">Path-Loss Calibration</h2>
          <p class="text-xs text-[#6B7280] mt-0.5">Collect ground-truth samples (RSSI = A - 10n log10(d))</p>
        </div>
        <span class="tel-badge font-mono">{{ samples.length }} samples</span>
      </div>

      <div class="p-5 space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-medium text-[#9CA3AF] mb-1.5">Target Access Point</label>
            <select
              v-model="selectedBssid"
              class="w-full bg-[#161F30] border border-[#374151] rounded-lg px-3 py-2 text-xs text-[#F9FAFB] font-mono focus:outline-none focus:border-[#06B6D4]"
            >
              <option value="" disabled>Select an AP...</option>
              <option v-for="net in networks" :key="net.bssid" :value="net.bssid">
                {{ net.ssid || 'Hidden' }} ({{ net.band }} · {{ net.signal !== null ? Math.round(net.signal) : '--' }} dBm)
              </option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-medium text-[#9CA3AF] mb-1.5">Actual Distance (m)</label>
            <input
              v-model.number="actualDistance"
              type="number"
              min="0.1"
              step="any"
              placeholder="e.g. 2.0"
              class="w-full bg-[#161F30] border border-[#374151] rounded-lg px-3 py-2 text-xs text-[#F9FAFB] font-mono focus:outline-none focus:border-[#06B6D4]"
            />
          </div>
        </div>

        <div class="flex items-center gap-3">
          <button
            @click="captureSample"
            :disabled="!canCapture"
            class="tel-btn"
          >
            Capture Sample
          </button>
          <button
            @click="saveCalibration"
            :disabled="samples.length < 3 || uniqueDistanceCount < 2 || isSaving"
            class="tel-btn tel-btn-primary"
            :title="uniqueDistanceCount < 2 ? 'Need samples at at least 2 different distances' : 'Fit & Save Profile'"
          >
            {{ isSaving ? 'Saving...' : 'Fit & Save Profile' }}
          </button>
          <button
            v-if="samples.length > 0"
            @click="samples = []"
            class="tel-btn text-[#9CA3AF]"
          >
            Clear
          </button>
        </div>

        <div v-if="samples.length >= 3 && uniqueDistanceCount < 2" class="text-xs font-mono px-3 py-2 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-[#F59E0B]">
          Capture samples at &ge; 2 different distances (e.g. 1m, 3m, 6m) to fit the path-loss slope.
        </div>

        <div v-if="statusMessage" class="text-xs font-mono px-3 py-2 rounded-lg bg-[#161F30] border border-[#1F2937]" :class="statusError ? 'text-[#EF4444]' : 'text-[#10B981]'">
          {{ statusMessage }}
        </div>

        <!-- Sample list -->
        <div v-if="samples.length > 0" class="max-h-36 overflow-y-auto divide-y divide-[#1F2937] border border-[#1F2937] rounded-lg bg-[#0B0F17]">
          <div v-for="(s, idx) in samples" :key="idx" class="px-3 py-2 flex items-center justify-between text-xs font-mono">
            <span class="text-[#F9FAFB]">Actual: {{ s.distance }} m</span>
            <span class="text-[#06B6D4]">RSSI: {{ s.rssi }} dBm</span>
            <span class="text-[#9CA3AF]">Est: {{ s.estimatedDistance ?? '--' }} m</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Model Evaluation Metrics -->
    <div class="tel-card overflow-hidden">
      <div class="px-5 py-3.5 border-b border-[#1F2937] flex items-center justify-between">
        <div>
          <h2 class="text-sm font-semibold text-[#F9FAFB]">Model Evaluation</h2>
          <p class="text-xs text-[#6B7280] mt-0.5">Error metrics from ground-truth samples</p>
        </div>
        <span class="tel-badge font-mono">{{ evalMetrics ? 'Active' : 'Pending' }}</span>
      </div>

      <div class="p-5">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3">
            <div class="text-lg font-bold font-mono text-[#F9FAFB]">{{ evalMetrics ? `${evalMetrics.mae} m` : '--' }}</div>
            <div class="text-[10px] uppercase tracking-wider text-[#6B7280] mt-1">MAE</div>
          </div>
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3">
            <div class="text-lg font-bold font-mono text-[#F9FAFB]">{{ evalMetrics ? `${evalMetrics.rmse} m` : '--' }}</div>
            <div class="text-[10px] uppercase tracking-wider text-[#6B7280] mt-1">RMSE</div>
          </div>
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3">
            <div class="text-lg font-bold font-mono text-[#F9FAFB]">{{ evalMetrics ? `${evalMetrics.mape}%` : '--' }}</div>
            <div class="text-[10px] uppercase tracking-wider text-[#6B7280] mt-1">MAPE</div>
          </div>
          <div class="bg-[#161F30] border border-[#1F2937] rounded-lg p-3">
            <div class="text-lg font-bold font-mono text-[#10B981]">{{ evalMetrics ? `${evalMetrics.within1m}%` : '--' }}</div>
            <div class="text-[10px] uppercase tracking-wider text-[#6B7280] mt-1">Within &plusmn;1m</div>
          </div>
        </div>

        <div v-if="fittedResult" class="mt-4 p-3 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-xs font-mono text-[#10B981]">
          Fitted Profile: A = {{ fittedResult.A.toFixed(2) }} dBm · n = {{ fittedResult.n.toFixed(2) }} · Fit RMSE = {{ fittedResult.rmse.toFixed(2) }} dB
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import type { WifiNetwork } from '~/types/wifi'

const props = defineProps<{
  networks: WifiNetwork[]
  environment: 'indoor' | 'outdoor'
}>()

interface GroundTruthSample {
  distance: number
  rssi: number
  estimatedDistance: number | null
  band: WifiNetwork['band']
}

const selectedBssid = ref('')
const actualDistance = ref<number | null>(2.0)
const samples = ref<GroundTruthSample[]>([])
const isSaving = ref(false)
const statusMessage = ref('')
const statusError = ref(false)
const fittedResult = ref<{ A: number; n: number; rmse: number } | null>(null)

const selectedNetwork = computed(() =>
  props.networks.find(n => n.bssid === selectedBssid.value) ?? null
)

const canCapture = computed(() =>
  selectedNetwork.value !== null &&
  selectedNetwork.value.signal !== null &&
  typeof actualDistance.value === 'number' &&
  Number.isFinite(actualDistance.value) &&
  actualDistance.value > 0
)

const uniqueDistanceCount = computed(() =>
  new Set(samples.value.map(s => s.distance)).size
)

function captureSample() {
  if (!canCapture.value || !selectedNetwork.value || actualDistance.value === null) return
  samples.value.push({
    distance: actualDistance.value,
    rssi: Math.round(selectedNetwork.value.signal! * 100) / 100,
    estimatedDistance: selectedNetwork.value.distance,
    band: selectedNetwork.value.band
  })
  statusMessage.value = ''
  statusError.value = false
}

async function saveCalibration() {
  if (samples.value.length < 3) return
  isSaving.value = true
  statusMessage.value = ''
  statusError.value = false

  try {
    const band = samples.value[0]?.band ?? '2.4GHz'
    const res = await $fetch<{ ok: boolean; profile: { A: number; n: number; rmse: number } }>(
      '/api/wifi/calibration/save',
      {
        method: 'POST',
        body: {
          band,
          environment: props.environment,
          samples: samples.value.map(s => ({ distance: s.distance, rssi: s.rssi }))
        }
      }
    )
    fittedResult.value = res.profile
    statusMessage.value = `Saved ${props.environment} ${band} calibration profile.`
  } catch (e: unknown) {
    statusError.value = true
    statusMessage.value = e instanceof Error ? e.message : 'Failed to save calibration'
  } finally {
    isSaving.value = false
  }
}

const evalMetrics = computed(() => {
  const valid = samples.value.filter(s => s.estimatedDistance !== null && s.distance > 0)
  if (valid.length === 0) return null

  const absErrors = valid.map(s => Math.abs(s.distance - s.estimatedDistance!))
  const sqErrors = valid.map(s => Math.pow(s.distance - s.estimatedDistance!, 2))
  const pctErrors = valid.map(s => Math.abs((s.distance - s.estimatedDistance!) / s.distance) * 100)
  const within1mCount = absErrors.filter(e => e <= 1.0).length

  return {
    mae: (absErrors.reduce((a, b) => a + b, 0) / valid.length).toFixed(2),
    rmse: Math.sqrt(sqErrors.reduce((a, b) => a + b, 0) / valid.length).toFixed(2),
    mape: (pctErrors.reduce((a, b) => a + b, 0) / valid.length).toFixed(1),
    within1m: Math.round((within1mCount / valid.length) * 100)
  }
})
</script>
