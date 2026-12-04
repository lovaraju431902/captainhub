import { backgroundArtwork, canvasArtwork, canvasBackgrounds, isRaster } from '../shared/canvas-backgrounds.mjs'
import { localImage } from './local-media.mjs'

export function setupBackgroundPanel({panel, frame, project, change, repaint, locked, notice, icon, escape, importCaptions}) {
  const artwork = frame.querySelector('#canvas-artwork')
  let previous, previousTime, previousAspect, previousFont
  let category = 'Animated'
  let backgroundUpload
  const empty = {}
  const controls = () => project().document.canvas ?? empty
  function paint(ms) {
    const canvas = controls()
    const time = canvas.overlays?.length ? ms : canvas.background?.startsWith('animated-') ? Math.floor(ms / 40) * 40 : 0
    const aspect = project().width / project().height || 9/16
    const uploadedFont = project().document.style.uploadedFont
    if (previous === canvas && previousTime === time && previousAspect === aspect && previousFont === uploadedFont) return
    previous = canvas
    previousTime = time
    previousAspect = aspect
    frame.classList.toggle('has-canvas-background', Boolean(canvas.background || canvas.backgroundImage))
    previousFont = uploadedFont
    artwork.innerHTML = canvasArtwork(canvas,'preview-canvas',time,aspect,uploadedFont)
    artwork.toggleAttribute('hidden',!artwork.childElementCount)
  }
  function render() {
    const canvas = controls()
    const image = isRaster(canvas.backgroundImage?.data) ? canvas.backgroundImage : null
    panel.innerHTML = '<section class="canvas-tools"><h3>Custom background</h3>' +
      '<div class="background-upload"><label class="background-drop" data-background-drop>' +
      (image ? '<img src="' + image.data + '" alt="" class="background-upload-thumb">' :
        '<span class="background-upload-icon" aria-hidden="true">' + icon('upload') + '</span>') +
      '<span class="background-upload-copy"><strong>' + (image ? escape(image.name) : 'Drop a background image') + '</strong>' +
      '<span>' + (image ? 'Custom background applied' : 'PNG, JPG or WebP · Up to 15 MB') + '</span></span>' +
      '<span class="background-upload-action">' + (image ? 'Replace image' : 'Choose file') + '</span>' +
      '<input type="file" data-canvas-image="backgroundImage" aria-label="' + (image ? 'Replace background image' : 'Upload background image') +
      '" accept="image/png,image/jpeg,image/webp"></label>' +
      (image ? '<button type="button" class="icon background-remove" title="Remove custom background" aria-label="Remove custom background" data-clear-background>' + icon('x') + '</button>' : '') +
      '<p class="background-upload-status" role="status"></p></div><h3>Background presets</h3>' +
      '<div class="canvas-category">' + ['Animated','Textures','Static'].map(name =>
        '<button type="button" class="button secondary" data-bg-category="' + name + '" aria-pressed="' + (category===name) + '">' + name + '</button>').join('') + '</div>' +
      '<div class="canvas-grid">' + canvasBackgrounds.filter(item => item.group===category).map(item =>
        '<button type="button" class="canvas-card" data-background="' + item.id + '" aria-pressed="' + (canvas.background===item.id) + '">' +
        '<span class="canvas-thumbnail"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
        backgroundArtwork(item.id,'card-'+item.id,1000,canvas.color) + '</svg></span><span>' + item.name + '</span></button>').join('') + '</div>' +
      '<div class="canvas-actions">' + (canvas.background
        ? '<button type="button" class="button secondary" data-clear-background>Clear background</button>' : '') +
      '<label>Solid color <input aria-label="Video background color" type="color" data-background-color value="' + (canvas.color || '#111826') + '"></label></div>' +
      '<h3>Local media</h3><div class="canvas-imports">' +
      '<label>Upload image overlay<input aria-label="Upload image overlay" type="file" accept="image/png,image/jpeg,image/webp" data-canvas-image="overlay"></label>' +
      (canvas.overlay ? '<small>' + escape(canvas.overlay.name) + '</small><div class="canvas-position">' + [['x','X'],['y','Y'],['size','Size']].map(([key,label]) =>
        '<label>' + label + '<input type="range" min="' + (key==='size'?5:0) + '" max="100" value="' + canvas.overlay[key] + '" data-overlay-position="' + key + '"></label>').join('') +
        '</div><button type="button" class="button secondary" data-clear-overlay>Remove image overlay</button>' : '') +
      '<button type="button" class="button secondary" data-import-caption-text>Import TXT or SRT</button></div></section>'
  }
  function update(patch, refresh = true) {
    project().document.canvas = {...controls(), ...patch}
    change()
    repaint()
    if (refresh) render()
  }
  panel.addEventListener('click',event => {
    if (locked()) return
    const target = event.target.closest('.canvas-tools button')
    if (!target) return
    if (target.dataset.bgCategory) {
      category = target.dataset.bgCategory
      render()
    } else if (target.dataset.background) {
      backgroundUpload = undefined
      update({background:target.dataset.background,backgroundImage:undefined})
      panel.querySelector('[data-background][aria-pressed="true"]')?.focus({preventScroll:true})
    } else if (target.hasAttribute('data-clear-background')) {
      backgroundUpload = undefined
      update({background:undefined,backgroundImage:undefined})
    }
    else if (target.hasAttribute('data-clear-overlay')) update({overlay:undefined})
    else if (target.hasAttribute('data-import-caption-text')) importCaptions()
  })
  panel.addEventListener('input',event => {
    if (locked()) return
    const field = event.target
    if (field.hasAttribute('data-background-color')) {
      backgroundUpload = undefined
      update({color:field.value,background:'static-solid-color',backgroundImage:undefined},false)
      panel.querySelectorAll('[data-background]').forEach(item=>item.setAttribute('aria-pressed',item.dataset.background==='static-solid-color'))
    }
    if (field.dataset.overlayPosition && controls().overlay) {
      update({overlay:{...controls().overlay,[field.dataset.overlayPosition]:Number(field.value)}},false)
    }
  })
  function updateUploadStatus(message, busy = false) {
    const upload = panel.querySelector('.background-upload')
    if (!upload) return
    upload.setAttribute('aria-busy',busy)
    upload.querySelector('.background-upload-status').textContent = message
  }
  async function uploadImage(key, file) {
    if (!file || locked()) return
    const current = project().document
    const token = {}
    if (key==='backgroundImage') {
      backgroundUpload = token
      updateUploadStatus('Preparing image…',true)
    }
    try {
      const image = await localImage(file)
      if (project().document !== current || locked() || (key==='backgroundImage' && backgroundUpload!==token)) return
      const artwork = key==='overlay' ? {overlay:{...image,x:50,y:50,size:38}} : {backgroundImage:image,background:undefined}
      update(artwork,Boolean(panel.querySelector('.canvas-tools')))
    } catch (error) {
      if (key==='overlay') notice(error.message)
      else if (backgroundUpload===token && project().document===current) updateUploadStatus(error.message)
    } finally {
      if (key==='backgroundImage' && backgroundUpload===token) {
        backgroundUpload = undefined
        panel.querySelector('.background-upload')?.removeAttribute('aria-busy')
      }
    }
  }
  panel.addEventListener('change',event => {
    if (event.target.hasAttribute('data-background-color') && !locked()) { render(); return }
    const key = event.target.dataset.canvasImage
    if (!key) return
    const file = event.target.files?.[0]
    event.target.value = ''
    void uploadImage(key,file)
  })
  panel.addEventListener('dragover',event => {
    const drop = event.target.closest('[data-background-drop]')
    if (!drop || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = locked() ? 'none' : 'copy'
    drop.toggleAttribute('data-dragging',!locked())
  })
  panel.addEventListener('dragleave',event => {
    const drop = event.target.closest('[data-background-drop]')
    if (drop && !drop.contains(event.relatedTarget)) drop.removeAttribute('data-dragging')
  })
  panel.addEventListener('drop',event => {
    const drop = event.target.closest('[data-background-drop]')
    if (!drop) return
    event.preventDefault()
    drop.removeAttribute('data-dragging')
    void uploadImage('backgroundImage',event.dataTransfer.files[0])
  })
  return {render,paint,invalidate:()=>{previous=undefined}}
}
