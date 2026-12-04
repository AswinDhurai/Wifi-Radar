
import { ref } from 'vue'
import type { WifiNetwork } from './useWifiScanner'

interface GraphNode {
  id: string
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  radius: number
  color: string
  label: string
  signal: number
  distance: number
  connected: boolean
  targetX: number
  targetY: number
  targetZ: number
}

interface GraphEdge {
  source: string
  target: string
  strength: number
}

const MAX_DISTANCE = 30
const MAX_VISUAL_RADIUS = 200

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function normalizeRSSI(rssi: number) {
  return clamp((rssi + 100) / 70, 0, 1)
}

function scaleDistance(distance: number) {
  const safeDistance = Math.max(0, distance)

  return (
    Math.log1p(Math.min(safeDistance, MAX_DISTANCE)) /
    Math.log1p(MAX_DISTANCE)
  ) * MAX_VISUAL_RADIUS
}

export function useThreeGraph() {
  const nodes = ref<GraphNode[]>([])
  const edges = ref<GraphEdge[]>([])

  const selectedNode = ref<GraphNode | null>(null)
  const hoveredNode = ref<GraphNode | null>(null)

  function updateGraph(networks: WifiNetwork[]) {
    const previousNodes = new Map(
      nodes.value.map(node => [node.id, node])
    )

    const deviceNode: GraphNode = {
      id: 'device',
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 12,
      color: '#06B6D4',
      label: 'Your Device',
      signal: 0,
      distance: 0,
      connected: true,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
    }

    const networkNodes: GraphNode[] = networks.map((net, i) => {
      const previous = previousNodes.get(net.bssid)

      const angle =
        (i / Math.max(networks.length, 1)) * Math.PI * 2

      // Honest 2D/polar radial layout (single receiver cannot measure elevation)
      const elevation = 0

      // Estimated distance from the upstream algorithm
      const distance = Math.max(0, net.distance)

      const visualDistance = scaleDistance(distance)

      const targetX = Math.cos(angle) * visualDistance
      const targetY = elevation
      const targetZ = Math.sin(angle) * visualDistance

      const signalQuality = normalizeRSSI(net.signal)

      return {
        id: net.bssid,
        x: previous?.x ?? targetX,
        y: previous?.y ?? targetY,
        z: previous?.z ?? targetZ,

        vx: previous?.vx ?? 0,
        vy: previous?.vy ?? 0,
        vz: previous?.vz ?? 0,

        radius: 5 + signalQuality * 7,
        color: net.signal !== null
          ? net.signal >= -60
            ? '#10B981'
            : net.signal >= -75
              ? '#F59E0B'
              : '#EF4444'
          : '#6B7280',
        label: net.ssid || 'Hidden',

        signal: net.signal,
        distance,
        connected: net.connected,

        targetX,
        targetY,
        targetZ,
      }
    })

    nodes.value = [deviceNode, ...networkNodes]

    edges.value = networks
      .filter(net => net.connected)
      .map(net => ({
        source: 'device',
        target: net.bssid,
        strength: normalizeRSSI(net.signal),
      }))

    // Refresh selected and hovered references after updates
    selectedNode.value = nodes.value.find(
      n => n.id === selectedNode.value?.id
    ) ?? null

    hoveredNode.value = nodes.value.find(
      n => n.id === hoveredNode.value?.id
    ) ?? null
  }

  function selectNode(nodeId: string) {
    selectedNode.value =
      nodes.value.find(n => n.id === nodeId) ?? null
  }

  function hoverNode(nodeId: string | null) {
    hoveredNode.value = nodeId
      ? nodes.value.find(n => n.id === nodeId) ?? null
      : null
  }

  return {
    nodes,
    edges,
    selectedNode,
    hoveredNode,
    updateGraph,
    selectNode,
    hoverNode,
  }
}
