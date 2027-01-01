/* The hidden WebView hosts the vector renderer. The native window presents completed
   premultiplied BGRA frames. One request in flight means no queued stale images. */
;(() => {
  const host = window.chrome?.webview
  if (!host?.addEventListener) return
  let pixels = null,
    buffer = null,
    seq = null,
    scene = null,
    stage = null
  host.addEventListener('sharedbufferreceived', (e) => {
    if (e.additionalData?.role !== 'companion') return
    if (buffer) host.releaseBuffer(buffer)
    buffer = e.getBuffer()
    const n = e.additionalData.width
    if (buffer.byteLength !== 4 + n * n * 4) return
    pixels = new Uint8Array(buffer, 4)
    seq = new Uint32Array(buffer, 0, 1)
    stage = document.createElement('canvas')
    stage.width = stage.height = n
    const current = seq
    Dragon.load()
      .then(() => {
        if (seq === current) seq[0] = 1
      })
      .catch((err) => {
        window.stageError = String(err)
        if (seq === current) seq[0] = 0xffffffff
      })
  })
  host.addEventListener('message', (e) => {
    const m = e.data
    if (!pixels || !m || m.role !== 'frame' || !Number.isFinite(m.time)) return
    try {
      if (!scene) scene = new Dragon.Animator(m.pose, m.time)
      Dragon.blink = m.blink !== false
      if (Number.isFinite(m.glance)) scene.glance(m.time, m.glance)
      scene.draw(stage, m.time, m.pose)
      const n = stage.width
      const src = stage.getContext('2d').getImageData(0, 0, n, n).data
      for (let i = 0; i < src.length; i += 4) {
        const a = src[i + 3]
        pixels[i] = (src[i + 2] * a + 127) / 255
        pixels[i + 1] = (src[i + 1] * a + 127) / 255
        pixels[i + 2] = (src[i] * a + 127) / 255
        pixels[i + 3] = a
      }
      seq[0] = m.seq
    } catch (err) {
      window.stageError = String(err)
      seq[0] = 0xffffffff
    }
  })
})()
