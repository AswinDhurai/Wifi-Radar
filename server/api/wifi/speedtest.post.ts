export default defineEventHandler(async () => {
  const downloadBytes = 5_000_000 // 5 MB
  const uploadBytes = 2_000_000 // 2 MB

  // 1. Measure latency (ping)
  const pingStart = performance.now()
  await fetch('https://speed.cloudflare.com/__down?bytes=0', {
    signal: AbortSignal.timeout(5000)
  })
  const pingMs = Math.round(performance.now() - pingStart)

  // 2. Measure download speed
  const dlStart = performance.now()
  const dlRes = await fetch(
    `https://speed.cloudflare.com/__down?bytes=${downloadBytes}`,
    { signal: AbortSignal.timeout(15000) }
  )
  if (!dlRes.ok) {
    throw createError({ statusCode: 502, statusMessage: 'Download speed test failed' })
  }
  const dlBuffer = await dlRes.arrayBuffer()
  const dlSeconds = Math.max((performance.now() - dlStart) / 1000, 0.001)
  const downloadMbps = Math.round(((dlBuffer.byteLength * 8) / dlSeconds / 1_000_000) * 100) / 100

  // 3. Measure upload speed
  const payload = new Uint8Array(uploadBytes)
  const ulStart = performance.now()
  const ulRes = await fetch('https://speed.cloudflare.com/__up', {
    method: 'POST',
    body: payload,
    signal: AbortSignal.timeout(15000)
  })
  if (!ulRes.ok) {
    throw createError({ statusCode: 502, statusMessage: 'Upload speed test failed' })
  }
  const ulSeconds = Math.max((performance.now() - ulStart) / 1000, 0.001)
  const uploadMbps = Math.round(((uploadBytes * 8) / ulSeconds / 1_000_000) * 100) / 100

  return {
    downloadMbps,
    uploadMbps,
    pingMs,
    timestamp: Date.now()
  }
})
