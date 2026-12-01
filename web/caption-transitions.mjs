import { defaultTransition, entrances, exits, hasMotion, transitionPose } from '../shared/caption-transitions.mjs'

export function setupCaptionTransitions({ panel, selected, captionList, trackKey, locked, change, preview, escape }) {
  const applyToAll = new Set()
  let animation
  const stateFor = () => selected()?.transitions || defaultTransition
  function stopPreview() {
    if (!animation) return
    cancelAnimationFrame(animation.frame)
    animation.label.removeAttribute('style')
    for (const word of animation.label.children) word.removeAttribute('style')
    animation = undefined
  }
  function render() {
    stopPreview()
    const cue = selected()
    const prefs = stateFor()
    if (!cue) {
      panel.innerHTML = '<p class="blank">Select a caption on the timeline to set its transitions.</p>'
      return
    }
    const cards = (direction, options) => options.map(([key,label]) => '<button type="button" class="transition-card" data-cue-motion="' + direction + '" data-transition="' +
      key + '" aria-pressed="' + (prefs[direction] === key) + '"><span class="motion-card-art"><span class="motion-card-label"><span>Make</span> <span>it</span> <span>viral</span></span></span><span>' + label + '</span></button>').join('')
    const scroll = panel.scrollTop
    panel.innerHTML = '<div class="cue-motion-panel"><p class="transition-target">Editing <strong>' + escape(cue.words.map(word => word.text).join(' ')) +
      '</strong></p><h3>In transition</h3><p>How the caption enters.</p><div class="transition-grid">' + cards('in',entrances) +
      '</div><h3>Out transition</h3><p>How the caption leaves.</p><div class="transition-grid">' + cards('out',exits) +
      '</div><label class="transition-switch"><input type="checkbox" data-transition-word ' + (prefs.word ? 'checked' : '') +
      '><span><strong>Word by word</strong><small>Animate each word using its speech timing.</small></span></label>' +
      '<label class="transition-switch"><input type="checkbox" data-transition-all ' + (applyToAll.has(trackKey()) ? 'checked' : '') +
      '><span><strong>Apply to all</strong><small>Use these transitions for all captions in the current track.</small></span></label></div>'
    panel.scrollTop = scroll
  }
  function save(prefs, direction) {
    for (const cue of applyToAll.has(trackKey()) ? captionList() : [selected()]) {
      if (!cue) continue
      if (hasMotion(prefs)) cue.transitions = { ...prefs }
      else delete cue.transitions
    }
    change()
    preview(selected(),direction)
  }
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-cue-motion]')
    if (!button || !selected() || locked()) return
    const direction = button.dataset.cueMotion
    save({ ...stateFor(), [direction]: button.dataset.transition },direction)
    for (const option of panel.querySelectorAll('[data-cue-motion="' + direction + '"]')) option.setAttribute('aria-pressed', option === button)
  })
  panel.addEventListener('change', event => {
    const input = event.target
    if (!selected() || locked()) return
    if (input.hasAttribute('data-transition-word')) save({...stateFor(),word:input.checked},'in')
    if (input.hasAttribute('data-transition-all')) {
      if (input.checked) {
        applyToAll.add(trackKey())
        save(stateFor())
      } else applyToAll.delete(trackKey())
    }
  })
  function animate(card) {
    if (!card || animation?.card === card || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    stopPreview()
    const type = card.dataset.transition
    if (type === 'default' || type === 'none') return
    const exit = card.dataset.cueMotion === 'out'
    const label = card.querySelector('.motion-card-label')
    const active = {card,label,start:performance.now()}
    function draw(now) {
      if (animation !== active || !card.isConnected) { if (animation === active) stopPreview(); return }
      const t = ((now-active.start) % 1550) / 560
      const start = Math.min(1,t)
      const pose = transitionPose(type,exit ? 1-start : start,exit)
      label.style.opacity = pose.opacity
      label.style.transform = `translate(${pose.x*13}px,${pose.y*13}px) rotate(${pose.rotation}deg) scale(${pose.sx},${pose.sy})`
      label.style.filter = pose.blur ? `blur(${pose.blur*13}px)` : ''
      label.style.clipPath = pose.reveal < 1 ? `inset(-25% ${(1-pose.reveal)*100}% -25% -10%)` : ''
      if (type === 'arc' || type === 'wave') for (const [index,part] of [...label.children].entries()) {
        const x=index-1
        const y=type==='arc' ? x*x*5-4 : Math.sin(now/280+x)*5
        part.style.transform = `translateY(${y*start}px) rotate(${x*13*start}deg)`
      }
      active.frame = requestAnimationFrame(draw)
    }
    animation=active
    active.frame=requestAnimationFrame(draw)
  }
  panel.addEventListener('pointerover',event => animate(event.target.closest('[data-cue-motion]')))
  panel.addEventListener('pointerout',event => { if (animation && !animation.card.contains(event.relatedTarget)) stopPreview() })
  panel.addEventListener('focusin',event => { if (event.target.matches(':focus-visible')) animate(event.target.closest('[data-cue-motion]')) })
  panel.addEventListener('focusout',stopPreview)
  return {render,stopPreview}
}
