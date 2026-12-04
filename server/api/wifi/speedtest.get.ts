export default defineEventHandler(async (event) => {
  setResponseHeaders(event, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  })

  const send = (data: Record<string, unknown>) => {
    event.node.res.write(`data: ${JSON.stringify(data)}\n\n`)
  }

  try {
    // 1. Ping phase (3 samples, take median)
    send({ phase: 'ping', pingMs: 0, downloadMbps: 0, uploadMbps: 0 })
    const pings: number[] = []
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now()
      await fetch('https://speed.cloudflare.com/__down?bytes=0', {
        signal: AbortSignal.timeout(4000),
      })
      pings.push(performance.now() - t0)
    }
    pings.sort((a, b) => a - b)
    const pingMs = Math.round(pings[1] ?? pings[0] ?? 0)
    send({ phase: 'ping', pingMs, downloadMbps: 0, uploadMbps: 0 })

    // 2. Download phase (4 parallel streams for up to 5s, streaming live Mbps)
    const dlStart = performance.now()
    let dlBytes = 0
    let lastEmit = dlStart
    const dlController = new AbortController()
    const dlTimeout = setTimeout(() => dlController.abort(), 5000)

    const streamWorker = async () => {
      try {
        const res = await fetch(
          'https://speed.cloudflare.com/__down?bytes=10000000',
          {
            signal: dlController.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
          }
        )
        if (!res.ok) return
        const reader = res.body?.getReader()
        if (!reader) return
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          dlBytes += value.byteLength
          const now = performance.now()
          if (now - lastEmit >= 150) {
            lastEmit = now
            const sec = Math.max((now - dlStart) / 1000, 0.05)
            const mbps = Math.round(((dlBytes * 8) / sec / 1_000_000) * 100) / 100
            send({ phase: 'download', pingMs, downloadMbps: mbps, uploadMbps: 0 })
          }
        }
      } catch {
        // AbortError at 5s is expected
      }
    }

    await Promise.all([streamWorker(), streamWorker(), streamWorker(), streamWorker()])
    clearTimeout(dlTimeout)

    // Fallback retry if parallel streams yielded 0 bytes
    if (dlBytes === 0) {
      const fallbackUrls = [
        'https://proof.ovh.net/files/10Mb.dat',
        'https://ash-speed.hetzner.com/100MB.bin'
      ]
      for (const url of fallbackUrls) {
        if (dlBytes > 0) break
        try {
          const fbController = new AbortController()
          const fbTimeout = setTimeout(() => fbController.abort(), 4000)
          const retryRes = await fetch(url, {
            signal: fbController.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
          })
          const reader = retryRes.body?.getReader()
          if (reader) {
            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              dlBytes += value.byteLength
              const now = performance.now()
              if (now - lastEmit >= 150) {
                lastEmit = now
                const sec = Math.max((now - dlStart) / 1000, 0.05)
                const mbps = Math.round(((dlBytes * 8) / sec / 1_000_000) * 100) / 100
                send({ phase: 'download', pingMs, downloadMbps: mbps, uploadMbps: 0 })
              }
            }
          }
          clearTimeout(fbTimeout)
        } catch {
          // AbortError at 4s or network error -> try next
        }
      }
    }

    const dlSec = Math.max((performance.now() - dlStart) / 1000, 0.1)
    const finalDownloadMbps =
      Math.round(((dlBytes * 8) / dlSec / 1_000_000) * 100) / 100
    send({ phase: 'download', pingMs, downloadMbps: finalDownloadMbps, uploadMbps: 0 })

    // 3. Upload phase (2MB chunks over up to 4s, streaming live Mbps)
    const ulStart = performance.now()
    let ulBytes = 0
    const chunk = new Uint8Array(1_000_000) // 1 MB
    const ulDeadline = ulStart + 4000

    const uploadWorker = async () => {
      while (performance.now() < ulDeadline) {
        try {
          const res = await fetch('https://speed.cloudflare.com/__up', {
            method: 'POST',
            body: chunk,
            signal: AbortSignal.timeout(5000),
          })
          if (res.ok) {
            ulBytes += chunk.byteLength
            const sec = Math.max((performance.now() - ulStart) / 1000, 0.05)
            const mbps = Math.round(((ulBytes * 8) / sec / 1_000_000) * 100) / 100
            send({
              phase: 'upload',
              pingMs,
              downloadMbps: finalDownloadMbps,
              uploadMbps: mbps,
            })
          }
        } catch {
          break
        }
      }
    }

    await Promise.all([uploadWorker(), uploadWorker()])

    // Fallback retry if parallel upload yielded 0 bytes
    if (ulBytes === 0) {
      try {
        const smallChunk = new Uint8Array(250_000)
        const retryUl = await fetch('https://speed.cloudflare.com/__up', {
          method: 'POST',
          body: smallChunk,
          signal: AbortSignal.timeout(8000)
        })
        if (retryUl.ok) {
          ulBytes = smallChunk.byteLength
        }
      } catch {
        // ignore
      }
    }

    const ulSec = Math.max((performance.now() - ulStart) / 1000, 0.1)
    const finalUploadMbps =
      Math.round(((ulBytes * 8) / ulSec / 1_000_000) * 100) / 100

    send({
      phase: 'done',
      pingMs,
      downloadMbps: finalDownloadMbps,
      uploadMbps: finalUploadMbps,
    })
  } catch (err) {
    send({
      phase: 'error',
      message: err instanceof Error ? err.message : 'Speed test failed',
    })
  } finally {
    event.node.res.end()
  }
})
