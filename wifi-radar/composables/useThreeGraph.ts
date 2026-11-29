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

export function useThreeGraph() {
  const nodes = ref<GraphNode[]>([])
  const edges = ref<GraphEdge[]>([])
  const selectedNode = ref<GraphNode | null>(null)
  const hoveredNode = ref<GraphNode | null>(null)

  function updateGraph(networks: WifiNetwork[]) {
    // Create device node (center)
    const deviceNode: GraphNode = {
      id: 'device',
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      radius: 12,
      color: '#00f5ff',
      label: 'Your Device',
      signal: 0,
      distance: 0,
      connected: true,
      targetX: 0, targetY: 0, targetZ: 0,
    }

    // Create network nodes positioned by distance and angle
    const networkNodes: GraphNode[] = networks.map((net, i) => {
      const angle = (i / networks.length) * Math.PI * 2
      const dist = Math.min(net.distance * 8, 200) // Scale for visualization
      const elevation = (Math.random() - 0.5) * 60

      return {
        id: net.bssid,
        x: Math.cos(angle) * dist,
        y: elevation,
        z: Math.sin(angle) * dist,
        vx: 0, vy: 0, vz: 0,
        radius: 6 + (net.signal + 100) / 10,
        color: net.color,
        label: net.ssid || 'Hidden',
        signal: net.signal,
        distance: net.distance,
        connected: net.connected,
        targetX: Math.cos(angle) * dist,
        targetY: elevation,
        targetZ: Math.sin(angle) * dist,
      }
    })

    nodes.value = [deviceNode, ...networkNodes]

    // Create edges for connected networks
    const newEdges: GraphEdge[] = []
    networks.forEach(net => {
      if (net.connected) {
        newEdges.push({
          source: 'device',
          target: net.bssid,
          strength: (net.signal + 100) / 100,
        })
      }
    })

    edges.value = newEdges
  }

  function selectNode(nodeId: string) {
    selectedNode.value = nodes.value.find(n => n.id === nodeId) || null
  }

  function hoverNode(nodeId: string | null) {
    hoveredNode.value = nodeId ? (nodes.value.find(n => n.id === nodeId) || null) : null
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
