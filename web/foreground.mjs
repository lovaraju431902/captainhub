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
  let sourceTime
  let matteTime
  function trackFrames(element, record) {
    if (!element.requestVideoFrameCallback) return
    const onFrame = (_, {mediaTime}) => {
      record(mediaTime)
      element.requestVideoFrameCallback(onFrame)
    }
    element.requestVideoFrameCallback(onFrame)
  }
  trackFrames(video, time => { sourceTime = time })
  trackFrames(matte, time => { matteTime = time })
  video.addEventListener('seeking', () => { sourceTime = undefined })
  for (const event of ['loadeddata', 'seeked']) {
    matte.addEventListener(event, () => { frameTime = -1; repaint() })
  }
  const hide = () => { canvas.hidden = true; return false }
  function update(url, ms, visible) {
    if (!url) {
      matte.pause()
      if (source) {
        source = ''
        matte.removeAttribute('src')
        matte.load()
      }
      return hide()
    }
    if (url !== source) {
      source = url
      matte.pause()
      matte.src = url
      frameTime = -1
      matteTime = undefined
    }
    if (matte.readyState < 2 || video.readyState < 2 || !mask || !view) return hide()
    const t = Math.min(video.paused ? ms / 1000 : sourceTime ?? video.currentTime, matte.duration)
    const drift = t - matte.currentTime
    if (Math.abs(drift) > (video.paused ? 0.03 : 0.18) && !matte.seeking) {
      matte.currentTime = t
      frameTime = -1
      matteTime = undefined
    }
    if (video.paused) matte.pause()
    else {
      matte.playbackRate = video.playbackRate * Math.min(1.18, Math.max(0.82, 1 + drift * 3))
      if (matte.paused && !matte.ended && !matte.seeking) void matte.play().catch(() => {})
    }
    const sampleTime = matteTime ?? matte.currentTime
    if (!visible || video.seeking || matte.seeking || Math.abs(sampleTime - t) > 0.065) return hide()
    if (frameTime !== sampleTime) {
      if (stencil.width !== matte.videoWidth || stencil.height !== matte.videoHeight) {
        stencil.width = matte.videoWidth
        stencil.height = matte.videoHeight
      }
      mask.drawImage(matte, 0, 0)
      const pixels = mask.getImageData(0, 0, stencil.width, stencil.height)
      for (let i = 0; i < pixels.data.length; i += 4) pixels.data[i + 3] = pixels.data[i]
      mask.putImageData(pixels, 0, 0)
      frameTime = sampleTime
    }
    const viewportWidth = canvas.parentElement.clientWidth
    const width = Math.min(video.videoWidth, Math.round(viewportWidth * devicePixelRatio))
    if (!width) return hide()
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
