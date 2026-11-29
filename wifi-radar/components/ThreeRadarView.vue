<template>
  <div ref="containerRef" class="w-full h-full relative bg-void-950/50">
    <canvas ref="canvasRef" class="w-full h-full" />

    <!-- Radar overlay elements -->
    <div class="absolute inset-0 pointer-events-none">
      <!-- Center crosshair -->
      <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div class="w-4 h-px bg-neon-cyan/20" />
        <div class="h-4 w-px bg-neon-cyan/20 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
      </div>

      <!-- Scanning overlay -->
      <div v-if="isScanning" class="scanning-line" />

      <!-- Corner decorations -->
      <div class="absolute top-3 left-3 w-6 h-6 border-t border-l border-neon-cyan/20" />
      <div class="absolute top-3 right-3 w-6 h-6 border-t border-r border-neon-cyan/20" />
      <div class="absolute bottom-3 left-3 w-6 h-6 border-b border-l border-neon-cyan/20" />
      <div class="absolute bottom-3 right-3 w-6 h-6 border-b border-r border-neon-cyan/20" />

      <!-- Distance rings legend -->
      <div class="absolute bottom-4 right-4 text-xs font-mono text-white/20 space-y-1">
        <div class="flex items-center gap-2">
          <div class="w-3 h-3 rounded-full border border-neon-cyan/30" />
          <span>10m</span>
        </div>
        <div class="flex items-center gap-2">
          <div class="w-3 h-3 rounded-full border border-neon-blue/30" />
          <span>25m</span>
        </div>
        <div class="flex items-center gap-2">
          <div class="w-3 h-3 rounded-full border border-neon-purple/30" />
          <span>50m+</span>
        </div>
      </div>

      <!-- Controls hint -->
      <div class="absolute top-4 left-4 text-[10px] font-mono text-white/15">
        <div>Drag to rotate · Scroll to zoom</div>
        <div>Click node for details</div>
      </div>
    </div>

    <!-- Tooltip -->
    <div
      v-if="tooltipData"
      class="absolute pointer-events-none glass-card px-3 py-2 text-xs z-50"
      :style="{ left: tooltipData.x + 'px', top: tooltipData.y + 'px', transform: 'translate(-50%, -120%)' }"
    >
      <div class="font-semibold text-white">{{ tooltipData.label }}</div>
      <div class="text-white/40 font-mono">{{ tooltipData.distance }}m · {{ tooltipData.signal }}dBm</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  Scene, PerspectiveCamera, WebGLRenderer,
  SphereGeometry, MeshPhongMaterial, Mesh,
  AmbientLight, PointLight, DirectionalLight,
  BufferGeometry, LineBasicMaterial, Line,
  Raycaster, Vector2,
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
}>()

const emit = defineEmits<{
  'node-select': [nodeId: string]
  'node-hover': [nodeId: string | null]
}>()

const containerRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const tooltipData = ref<{ x: number; y: number; label: string; distance: string; signal: number } | null>(null)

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

  // Camera
  camera = new PerspectiveCamera(60, width / height, 0.1, 2000)
  camera.position.set(0, 150, 250)
  camera.lookAt(0, 0, 0)

  // Renderer
  renderer = new WebGLRenderer({
    canvas: canvasRef.value,
    antialias: true,
    alpha: true,
  })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setClearColor(0x050510, 0.3)

  // Controls
  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.05
  controls.minDistance = 50
  controls.maxDistance = 500
  controls.maxPolarAngle = Math.PI / 2.2
  controls.autoRotate = true
  controls.autoRotateSpeed = 0.3

  // Lights
  const ambientLight = new AmbientLight(0x334466, 0.4)
  scene.add(ambientLight)

  const pointLight = new PointLight(0x00f5ff, 1.5, 500)
  pointLight.position.set(0, 100, 0)
  scene.add(pointLight)

  const dirLight = new DirectionalLight(0x0088ff, 0.5)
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
  createSweepLine()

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
  const colors = [0x00f5ff, 0x00f5ff, 0x0088ff, 0x8b5cf6, 0x8b5cf6]

  scales.forEach((scale, i) => {
    const ringGeo = new TorusGeometry(scale, 0.15, 8, 64)
    const ringMat = new MeshBasicMaterial({
      color: colors[i],
      transparent: true,
      opacity: 0.08 - i * 0.012,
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
    const mat = new LineBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.03 })
    const line = new Line(geo, mat)
    ringGroup.add(line)
  }
}

function createParticles() {
  const count = 600
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 400
    positions[i * 3 + 1] = Math.random() * 150
    positions[i * 3 + 2] = (Math.random() - 0.5) * 400
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const mat = new PointsMaterial({
    color: 0x00f5ff,
    size: 0.8,
    transparent: true,
    opacity: 0.15,
    blending: AdditiveBlending,
  })
  const particles = new Points(geo, mat)
  particleGroup.add(particles)
}

function createSweepLine() {
  const geo = new BufferGeometry()
  const positions = new Float32Array([0, -4.5, 0, 150, -4.5, 0])
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const mat = new LineBasicMaterial({
    color: 0x00f5ff,
    transparent: true,
    opacity: 0.15,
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

  // Create edge lines for connections
  props.edges.forEach((edge) => {
    const sourceMesh = meshMap.get(edge.source)
    const targetMesh = meshMap.get(edge.target)
    if (!sourceMesh || !targetMesh) return

    const geo = new BufferGeometry()
    const positions = new Float32Array([
      sourceMesh.position.x, sourceMesh.position.y, sourceMesh.position.z,
      targetMesh.position.x, targetMesh.position.y, targetMesh.position.z,
    ])
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3))

    const mat = new LineBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.4 * edge.strength,
      linewidth: 2,
    })
    const line = new Line(geo, mat)
    edgeGroup.add(line)

    // Data flow dot at midpoint
    const midX = (sourceMesh.position.x + targetMesh.position.x) / 2
    const midY = (sourceMesh.position.y + targetMesh.position.y) / 2
    const midZ = (sourceMesh.position.z + targetMesh.position.z) / 2

    const dotGeo = new SphereGeometry(1, 8, 8)
    const dotMat = new MeshBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.6,
      blending: AdditiveBlending,
    })
    const dot = new Mesh(dotGeo, dotMat)
    dot.position.set(midX, midY, midZ)
    dot.userData.isFlowDot = true
    edgeGroup.add(dot)
  })
}

function animate() {
  animationId = requestAnimationFrame(animate)
  time += 0.01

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

watch(() => props.nodes, () => {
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
