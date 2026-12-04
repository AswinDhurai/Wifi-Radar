<template>
  <div ref="containerRef" class="w-full h-full relative bg-[#0B0F17]">
    <canvas ref="canvasRef" class="w-full h-full" />

    <!-- Radar overlay elements -->
    <div class="absolute inset-0 pointer-events-none">
      <!-- Center crosshair -->
      <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div class="w-4 h-px bg-[#06B6D4]/30" />
        <div class="h-4 w-px bg-[#06B6D4]/30 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
      </div>

      <!-- Scanning overlay -->
      <div v-if="isScanning" class="scanning-line" />

      <!-- Distance rings legend -->
      <div class="absolute bottom-4 right-4 bg-[#111827]/90 border border-[#1F2937] rounded-lg px-3 py-2 text-xs font-mono text-[#9CA3AF] space-y-1.5">
        <div class="flex items-center gap-2">
          <div class="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
          <span>&ge; -60 dBm (Strong)</span>
        </div>
        <div class="flex items-center gap-2">
          <div class="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
          <span>-61 to -75 dBm</span>
        </div>
        <div class="flex items-center gap-2">
          <div class="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
          <span>&lt; -75 dBm (Weak)</span>
        </div>
      </div>

      <!-- Controls hint -->
      <div class="absolute top-4 left-4 bg-[#111827]/90 border border-[#1F2937] rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-[#9CA3AF]">
        <div>Radial distance view (angle is arbitrary)</div>
        <div class="text-[#6B7280]">Drag to orbit · Scroll to zoom · Click node</div>
      </div>

      <!-- Auto-Orbit Switch -->
      <button
        @click="toggleAutoOrbit"
        class="pointer-events-auto absolute top-4 right-4 inline-flex items-center gap-2 bg-[#111827]/90 border border-[#1F2937] hover:border-[#374151] rounded-lg px-3 py-1.5 text-[11px] font-mono transition-colors"
        :class="autoOrbit ? 'text-[#06B6D4] border-[#06B6D4]/50' : 'text-[#9CA3AF]'"
      >
        <span class="w-2 h-2 rounded-full" :class="autoOrbit ? 'bg-[#06B6D4] animate-pulse' : 'bg-[#4B5563]'" />
        Auto-Orbit: {{ autoOrbit ? 'On' : 'Off' }}
      </button>
    </div>

    <!-- Edge Distance Labels (Active Connection + Selected Node) -->
    <div class="absolute inset-0 pointer-events-none overflow-hidden">
      <div
        v-for="lbl in edgeLabels"
        :key="lbl.id"
        class="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-[#111827]/95 border text-[11px] font-mono font-semibold whitespace-nowrap shadow"
        :class="lbl.isSelected ? 'border-[#06B6D4] text-[#06B6D4]' : 'border-[#10B981] text-[#10B981]'"
        :style="{ left: lbl.x + 'px', top: lbl.y + 'px' }"
      >
        {{ lbl.distance }} m
      </div>
    </div>

    <!-- Tooltip -->
    <div
      v-if="tooltipData"
      class="absolute pointer-events-none bg-[#111827] border border-[#374151] rounded-lg px-3 py-2 text-xs z-50 shadow-lg"
      :style="{ left: tooltipData.x + 'px', top: tooltipData.y + 'px', transform: 'translate(-50%, -120%)' }"
    >
      <div class="font-semibold text-[#F9FAFB]">{{ tooltipData.label }}</div>
      <div class="text-[#9CA3AF] font-mono">{{ tooltipData.distance }}m · {{ tooltipData.signal }} dBm</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  Scene, PerspectiveCamera, WebGLRenderer,
  SphereGeometry, MeshPhongMaterial, Mesh,
  AmbientLight, PointLight, DirectionalLight,
  BufferGeometry, LineBasicMaterial, Line,
  Raycaster, Vector2, Vector3,
  Color, Group, DoubleSide,
  Float32BufferAttribute,
  AdditiveBlending,
  Points, PointsMaterial,
  TorusGeometry,
  MeshBasicMaterial,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { WifiNetwork } from '~/composables/useWifiScanner'

const props = defineProps<{
  networks: WifiNetwork[]
  nodes: any[]
  edges: any[]
  isScanning: boolean
  selectedId?: string | null
}>()

const emit = defineEmits<{
  'node-select': [nodeId: string]
  'node-hover': [nodeId: string | null]
}>()

const containerRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const tooltipData = ref<{ x: number; y: number; label: string; distance: string; signal: number } | null>(null)
const edgeLabels = ref<Array<{ id: string; x: number; y: number; distance: string; isSelected: boolean }>>([])
const autoOrbit = ref(false)

function toggleAutoOrbit() {
  autoOrbit.value = !autoOrbit.value
  if (controls) {
    controls.autoRotate = autoOrbit.value
  }
}

let scene: Scene
let camera: PerspectiveCamera
let renderer: WebGLRenderer
let controls: OrbitControls
let raycaster: Raycaster
let mouse: Vector2
let animationId: number
let nodeGroup: Group
let edgeGroup: Group
let ringGroup: Group
let particleGroup: Group
let meshMap: Map<string, Mesh> = new Map()
let sweepLine: Line | null = null
let time = 0

function initScene() {
  if (!canvasRef.value || !containerRef.value) return

  const container = containerRef.value
  const width = container.clientWidth
  const height = container.clientHeight

  // Scene
  scene = new Scene()

  // Camera (top-down 360° radial view on initial render)
  camera = new PerspectiveCamera(60, width / height, 0.1, 2000)
  camera.position.set(0, 250, 1)
  camera.lookAt(0, 0, 0)

  // Renderer
  renderer = new WebGLRenderer({
    canvas: canvasRef.value,
    antialias: true,
    alpha: true,
  })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setClearColor(0x0b0f17, 1)

  // Controls
  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.05
  controls.minDistance = 50
  controls.maxDistance = 500
  controls.maxPolarAngle = Math.PI / 2.2
  controls.autoRotate = autoOrbit.value
  controls.autoRotateSpeed = 0.3

  // Lights
  const ambientLight = new AmbientLight(0xffffff, 0.85)
  scene.add(ambientLight)

  const pointLight = new PointLight(0xffffff, 1.0, 500)
  pointLight.position.set(0, 120, 0)
  scene.add(pointLight)

  const dirLight = new DirectionalLight(0xffffff, 0.7)
  dirLight.position.set(50, 100, 50)
  scene.add(dirLight)

  // Groups
  nodeGroup = new Group()
  edgeGroup = new Group()
  ringGroup = new Group()
  particleGroup = new Group()
  scene.add(ringGroup)
  scene.add(edgeGroup)
  scene.add(nodeGroup)
  scene.add(particleGroup)

  // Create radar rings (ground plane)
  createRadarRings()
  createParticles()

  // Raycaster
  raycaster = new Raycaster()
  mouse = new Vector2()

  // Events
  renderer.domElement.addEventListener('mousemove', onMouseMove)
  renderer.domElement.addEventListener('click', onClick)
  window.addEventListener('resize', onResize)
}

function createRadarRings() {
  const scales = [10, 25, 50, 100, 150]

  scales.forEach((scale, i) => {
    const ringGeo = new TorusGeometry(scale, 0.25, 8, 64)
    const ringMat = new MeshBasicMaterial({
      color: 0x374151,
      transparent: true,
      opacity: 0.45 - i * 0.05,
      side: DoubleSide,
    })
    const ring = new Mesh(ringGeo, ringMat)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = -5
    ringGroup.add(ring)
  })

  // Grid radial lines
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2
    const geo = new BufferGeometry()
    const positions = new Float32Array([
      0, -5, 0,
      Math.cos(angle) * 150, -5, Math.sin(angle) * 150,
    ])
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
    const mat = new LineBasicMaterial({ color: 0x1f2937, transparent: true, opacity: 0.5 })
    const line = new Line(geo, mat)
    ringGroup.add(line)
  }
}

function createParticles() {
  const count = 150
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 400
    positions[i * 3 + 1] = Math.random() * 120
    positions[i * 3 + 2] = (Math.random() - 0.5) * 400
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const mat = new PointsMaterial({
    color: 0x374151,
    size: 1.0,
    transparent: true,
    opacity: 0.25,
  })
  const particles = new Points(geo, mat)
  particleGroup.add(particles)
}

function createSweepLine() {
  const geo = new BufferGeometry()
  const positions = new Float32Array([0, -4.5, 0, 150, -4.5, 0])
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const mat = new LineBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.65,
  })
  sweepLine = new Line(geo, mat)
  ringGroup.add(sweepLine)
}

function updateNodes() {
  // Clear existing nodes
  while (nodeGroup.children.length > 0) {
    const child = nodeGroup.children[0]
    nodeGroup.remove(child)
  }
  meshMap.clear()

  // Clear existing edges
  while (edgeGroup.children.length > 0) {
    edgeGroup.remove(edgeGroup.children[0])
  }

  if (props.nodes.length === 0) return

  // Create sphere nodes
  props.nodes.forEach((node) => {
    const isDevice = node.id === 'device'
    const radius = isDevice ? 5 : Math.max(2, (node.signal + 100) / 15)
    const color = new Color(node.color)

    // Main sphere
    const geo = new SphereGeometry(radius, 32, 32)
    const mat = new MeshPhongMaterial({
      color,
      emissive: color,
      emissiveIntensity: isDevice ? 0.5 : 0.3,
      transparent: true,
      opacity: 0.9,
      shininess: 100,
    })
    const mesh = new Mesh(geo, mat)
    mesh.position.set(node.x, node.y, node.z)
    mesh.userData = {
      nodeId: node.id,
      label: node.label,
      signal: node.signal,
      distance: node.distance,
    }

    // Outer glow sphere
    const glowGeo = new SphereGeometry(radius * 1.6, 16, 16)
    const glowMat = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.08,
      blending: AdditiveBlending,
    })
    const glow = new Mesh(glowGeo, glowMat)
    mesh.add(glow)

    // Ring indicator for connected nodes
    if (node.connected && !isDevice) {
      const ringGeo = new TorusGeometry(radius * 2.2, 0.3, 8, 32)
      const ringMat = new MeshBasicMaterial({
        color: 0x00ff88,
        transparent: true,
        opacity: 0.4,
      })
      const ring = new Mesh(ringGeo, ringMat)
      ring.rotation.x = Math.PI / 2
      mesh.add(ring)
    }

    // Pulse ring for central device
    if (isDevice) {
      const pulseGeo = new TorusGeometry(8, 0.2, 8, 32)
      const pulseMat = new MeshBasicMaterial({
        color: 0x00f5ff,
        transparent: true,
        opacity: 0.2,
      })
      const pulse = new Mesh(pulseGeo, pulseMat)
      pulse.rotation.x = -Math.PI / 2
      pulse.userData.isPulse = true
      mesh.add(pulse)
    }

    nodeGroup.add(mesh)
    meshMap.set(node.id, mesh)
  })

  // Create edge lines for active connection + selected node
  const drawnTargets = new Set<string>()
  const edgeTargets: Array<{ targetId: string; color: number; isSelected: boolean }> = []

  props.edges.forEach((edge) => {
    drawnTargets.add(edge.target)
    edgeTargets.push({ targetId: edge.target, color: 0x10b981, isSelected: false })
  })

  if (props.selectedId && !drawnTargets.has(props.selectedId)) {
    edgeTargets.push({ targetId: props.selectedId, color: 0x06b6d4, isSelected: true })
  }

  edgeTargets.forEach(({ targetId, color }) => {
    const sourceMesh = meshMap.get('device')
    const targetMesh = meshMap.get(targetId)
    if (!sourceMesh || !targetMesh) return

    const geo = new BufferGeometry()
    const positions = new Float32Array([
      sourceMesh.position.x, sourceMesh.position.y, sourceMesh.position.z,
      targetMesh.position.x, targetMesh.position.y, targetMesh.position.z,
    ])
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3))

    const mat = new LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      linewidth: 2,
    })
    const line = new Line(geo, mat)
    edgeGroup.add(line)
  })
}

function animate() {
  animationId = requestAnimationFrame(animate)
  time += 0.01

  // Update projected 2D edge distance labels
  if (containerRef.value && camera && meshMap.size > 0) {
    const width = containerRef.value.clientWidth
    const height = containerRef.value.clientHeight
    const sourceMesh = meshMap.get('device')
    const labels: Array<{ id: string; x: number; y: number; distance: string; isSelected: boolean }> = []

    if (sourceMesh) {
      const targets: Array<{ id: string; isSelected: boolean }> = props.edges.map(e => ({
        id: e.target,
        isSelected: false,
      }))
      if (props.selectedId && !targets.some(t => t.id === props.selectedId)) {
        targets.push({ id: props.selectedId, isSelected: true })
      }

      targets.forEach(({ id, isSelected }) => {
        const targetMesh = meshMap.get(id)
        const node = props.nodes.find(n => n.id === id)
        if (!targetMesh || !node || node.distance === null || node.distance === undefined) return

        const mid = new Vector3(
          (sourceMesh.position.x + targetMesh.position.x) / 2,
          (sourceMesh.position.y + targetMesh.position.y) / 2,
          (sourceMesh.position.z + targetMesh.position.z) / 2
        )
        mid.project(camera)

        if (mid.z < 1) {
          labels.push({
            id,
            x: (mid.x * 0.5 + 0.5) * width,
            y: (-mid.y * 0.5 + 0.5) * height,
            distance: String(node.distance),
            isSelected,
          })
        }
      })
    }
    edgeLabels.value = labels
  }

  // Rotate sweep line during scanning
  if (sweepLine && props.isScanning) {
    sweepLine.rotation.y += 0.02
  }

  // Animate nodes
  nodeGroup.children.forEach((child) => {
    if (child instanceof Mesh) {
      // Gentle floating
      child.position.y += Math.sin(time * 1.5 + child.position.x * 0.05) * 0.015

      // Animate pulse rings and glows
      child.children.forEach((sub) => {
        if (sub instanceof Mesh && sub.userData.isPulse) {
          const scale = 1 + Math.sin(time * 2) * 0.2
          sub.scale.set(scale, scale, 1)
          const m = sub.material as MeshBasicMaterial
          m.opacity = 0.2 * (1 - Math.sin(time * 2) * 0.5)
        }
      })
    }
  })

  // Animate flow dots along edges
  edgeGroup.children.forEach((child) => {
    if (child instanceof Mesh && child.userData.isFlowDot) {
      const scale = 0.8 + Math.sin(time * 3) * 0.3
      child.scale.setScalar(scale)
    }
  })

  // Slowly rotate particles
  if (particleGroup.children[0]) {
    particleGroup.children[0].rotation.y += 0.0003
  }

  controls.update()
  renderer.render(scene, camera)
}

function onMouseMove(event: MouseEvent) {
  if (!containerRef.value) return
  const rect = containerRef.value.getBoundingClientRect()
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(mouse, camera)
  const intersects = raycaster.intersectObjects(nodeGroup.children, false)

  if (intersects.length > 0) {
    const obj = intersects[0].object
    const data = obj.userData
    if (data.nodeId) {
      tooltipData.value = {
        x: event.clientX - (containerRef.value.getBoundingClientRect().left || 0),
        y: event.clientY - (containerRef.value.getBoundingClientRect().top || 0),
        label: data.label,
        distance: String(data.distance),
        signal: data.signal,
      }
      emit('node-hover', data.nodeId)
      document.body.style.cursor = 'pointer'
    }
  } else {
    tooltipData.value = null
    emit('node-hover', null)
    document.body.style.cursor = 'default'
  }
}

function onClick(event: MouseEvent) {
  if (!containerRef.value) return
  const rect = containerRef.value.getBoundingClientRect()
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(mouse, camera)
  const intersects = raycaster.intersectObjects(nodeGroup.children, false)

  if (intersects.length > 0) {
    const data = intersects[0].object.userData
    if (data.nodeId) {
      emit('node-select', data.nodeId)
    }
  }
}

function onResize() {
  if (!containerRef.value) return
  const width = containerRef.value.clientWidth
  const height = containerRef.value.clientHeight
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height)
}

watch(() => [props.nodes, props.edges, props.selectedId], () => {
  if (scene) updateNodes()
}, { deep: true })

onMounted(() => {
  nextTick(() => {
    initScene()
    animate()
  })
})

onBeforeUnmount(() => {
  if (animationId) cancelAnimationFrame(animationId)
  renderer?.dispose()
  window.removeEventListener('resize', onResize)
})
</script>
