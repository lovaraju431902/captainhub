// Keep the foreground matte on the source video's clock, including while scrubbing.
export function foregroundPreview(video, canvas, repaint) {
  const matte = document.createElement('video')
  matte.muted = true
  matte.playsInline = true
  matte.preload = 'auto'
  const stencil = document.createElement('canvas')
  const mask = stencil.getContext('2d', { willReadFrequently: true })
  const view = canvas.getContext('2d')
  let source = ''
  let frameTime = -1
  for (const event of ['loadeddata', 'seeked']) {
    matte.addEventListener(event, () => { frameTime = -1; repaint() })
  }
  function update(url, ms) {
    if (!url) {
      matte.pause()
      canvas.hidden = true
      return false
    }
    if (url !== source) {
      source = url
      matte.pause()
      matte.src = url
      frameTime = -1
    }
    if (matte.readyState < 2 || video.readyState < 2 || !mask || !view) {
      canvas.hidden = true
      return false
    }
    const t = Math.min(ms / 1000, matte.duration)
    const delta = Math.abs(matte.currentTime - t)
    if (delta > (video.paused ? 0.035 : 0.09) && !matte.seeking) {
      matte.currentTime = t
      frameTime = -1
    }
    if (video.paused) matte.pause()
    else if (matte.paused && !matte.ended) void matte.play().catch(() => {})
    if (video.seeking || matte.seeking || (delta > 0.09 && !matte.ended)) {
      canvas.hidden = true
      return false
    }
    const sampleTime = Math.floor(matte.currentTime * 24 + 0.01)
    if (frameTime !== sampleTime) {
      stencil.width = matte.videoWidth
      stencil.height = matte.videoHeight
      mask.drawImage(matte, 0, 0)
      const pixels = mask.getImageData(0, 0, stencil.width, stencil.height)
      for (let i = 0; i < pixels.data.length; i += 4) pixels.data[i + 3] = pixels.data[i]
      mask.putImageData(pixels, 0, 0)
      frameTime = sampleTime
    }
    const viewportWidth = canvas.parentElement.clientWidth
    const width = Math.min(video.videoWidth, Math.round(viewportWidth * devicePixelRatio))
    if (!width) return false
    const height = Math.round(width * video.videoHeight / video.videoWidth)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    view.globalCompositeOperation = 'source-over'
    view.clearRect(0, 0, width, height)
    view.drawImage(video, 0, 0, width, height)
    view.globalCompositeOperation = 'destination-in'
    view.drawImage(stencil, 0, 0, width, height)
    canvas.hidden = false
    return true
  }
  return { update }
}
