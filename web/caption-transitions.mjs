import { defaultTransition, entrances, exits, hasMotion, isLetterAnimation, letterAnimationPose, letterAnimations, transitionPose, transitionWindow, wordAnimationPose, wordAnimations } from '../shared/caption-transitions.mjs'

export function setupCaptionTransitions({ panel, selected, captionList, trackKey, locked, change, preview, repaint, escape }) {
  const applyToAll = new Set()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let animation
  const stateFor = () => selected()?.transitions || defaultTransition
  function stopPreview() {
    if (!animation) return
    const { frame, label } = animation
    animation = undefined
    cancelAnimationFrame(frame)
    label.removeAttribute('style')
    for (const word of label.children) word.removeAttribute('style')
    preview(null)
  }
  function render() {
    stopPreview()
    const cue = selected()
    const prefs = stateFor()
    if (!cue) {
      panel.innerHTML = '<p class="blank">Select a caption on the timeline to set its transitions.</p>'
      return
    }
    const cards = (direction, options, letters = false) => {
      const sample = letters ? [...'Motion'].map(letter => '<span>'+letter+'</span>').join('') : '<span>Make</span> <span>it</span> <span>land.</span>'
      return options.map(([key,label]) => '<button type="button" class="transition-card" data-cue-motion="' + direction + '" data-transition="' +
        key + '" aria-pressed="' + ((prefs[direction] ?? 'none') === key) + '"><span class="motion-card-art" aria-hidden="true"><span class="motion-card-label">'+sample+'</span></span><span>' + label + '</span></button>').join('')
    }
    const scroll = panel.scrollTop
    panel.innerHTML = '<div class="cue-motion-panel"><p class="transition-target">Editing <strong>' + escape(cue.words.map(word => word.text).join(' ')) +
      '</strong></p><div class="word-animation-heading"><h3>Spoken caption animations</h3><p>Hover or focus to preview. Click to select.</p></div>'+
      '<label class="transition-switch"><input type="checkbox" data-transition-all ' + (applyToAll.has(trackKey()) ? 'checked' : '') +
      '><span><strong>Apply to track</strong><small>Copy these motion settings across the current track.</small></span></label>'+
      '<h3>Letter animations</h3><div class="transition-grid word-animation-grid">'+cards('wordEffect',letterAnimations,true)+'</div>'+
      '<h3>Word animations</h3><div class="transition-grid word-animation-grid">'+cards('wordEffect',[['none','Off'],...wordAnimations])+'</div>'+
      '<h3>Caption entrance</h3><div class="transition-grid">' + cards('in',entrances) +
      '</div><h3>Out transition</h3><p>How the caption leaves.</p><div class="transition-grid">' + cards('out',exits) +
      '</div><label class="transition-switch"><input type="checkbox" data-transition-word ' + (prefs.word ? 'checked' : '') +
      '><span><strong>Use caption transitions per word</strong><small>Use the entrance and exit above for each spoken word.</small></span></label></div>'
    panel.scrollTop = scroll
  }
  function save(prefs) {
    for (const cue of applyToAll.has(trackKey()) ? captionList() : [selected()]) {
      if (!cue) continue
      if (hasMotion(prefs)) cue.transitions = { ...prefs }
      else delete cue.transitions
    }
    change()
    repaint()
  }
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-cue-motion]')
    if (!button || !selected() || locked()) return
    const direction = button.dataset.cueMotion
    stopPreview()
    const value = button.dataset.transition
    if (direction === 'wordEffect') {
      save({...stateFor(),word:false,wordEffect:value==='none'?undefined:value})
      panel.querySelector('[data-transition-word]').checked = false
    } else save({ ...stateFor(), [direction]: value })
    for (const option of panel.querySelectorAll('[data-cue-motion="' + direction + '"]')) option.setAttribute('aria-pressed', option === button)
    animate(button, true)
  })
  panel.addEventListener('change', event => {
    const input = event.target
    if (!selected() || locked()) return
    if (input.hasAttribute('data-transition-word')) {
      stopPreview()
      save({...stateFor(),word:input.checked,...(input.checked && {wordEffect:undefined})})
      if (input.checked) for (const option of panel.querySelectorAll('[data-cue-motion="wordEffect"]')) {
        option.setAttribute('aria-pressed',option.dataset.transition==='none')
      }
    }
    if (input.hasAttribute('data-transition-all')) {
      if (input.checked) {
        applyToAll.add(trackKey())
        save(stateFor())
      } else applyToAll.delete(trackKey())
    }
  })
  function animate(card, once = false) {
    const cue = selected()
    if (!card || animation?.card === card || !cue || locked() || reducedMotion.matches) return
    stopPreview()
    const type = card.dataset.transition
    const direction = card.dataset.cueMotion
    const perWord = direction === 'wordEffect'
    const letters = isLetterAnimation(type)
    if (perWord && type === 'none') return
    const exit = direction === 'out'
    const label = card.querySelector('.motion-card-label')
    const length = cue.end - cue.start
    const spokenStart = perWord ? Math.max(cue.start, cue.words[0]?.start ?? cue.start) : cue.start
    const prefs = { in:'none', out:'none', word:!perWord && stateFor().word, [direction]:type }
    const window = transitionWindow(type, length, 1000)
    const span = perWord ? Math.min(1800,cue.end-spokenStart) : prefs.word ? length : Math.min(length / 2, Math.max(440, window))
    const playback = perWord ? Math.max(1000,span) : Math.min(1250, Math.max(1, span))
    const lead = exit ? 280 : 0
    const loop = lead + playback + (exit ? 350 : 480)
    const active = {card,label,start:performance.now(),cue:{...cue,transitions:prefs}}
    function draw(now) {
      if (animation !== active) return
      if (!card.isConnected || locked() || reducedMotion.matches || (once && now-active.start >= loop)) { stopPreview(); return }
      const elapsed = Math.max(0, (now-active.start) % loop - lead)
      if (perWord) {
        preview(active.cue, Math.min(cue.end-1,spokenStart+Math.min(span,elapsed/playback*span)))
        for (const [index,part] of [...label.children].entries()) {
          const spoken=index*250
          const pose=letters ? letterAnimationPose(type,elapsed,0,365,playback,index,label.children.length)
            : wordAnimationPose(type,elapsed,spoken,spoken+250,playback,index)
          part.style.opacity=pose?.opacity ?? 0
          part.style.transform=pose? `translate(${pose.x*12}px,${pose.y*12}px) rotate(${pose.rotation}deg) scale(${pose.sx},${pose.sy})` : ''
          part.style.filter=pose?.blur ? `blur(${pose.blur*12}px)` : ''
          part.style.clipPath=pose&&pose.reveal<1 ? `inset(-20% ${(1-pose.reveal)*100}% -20% -12%)` : ''
        }
        active.frame=requestAnimationFrame(draw)
        return
      }
      const offset = Math.min(span, elapsed / playback * span)
      const fromEdge = exit ? span - offset : offset
      const visibility = Math.min(1, fromEdge / window)
      const pose = transitionPose(type,visibility,exit)
      const previewMs = exit ? cue.end - fromEdge : cue.start + fromEdge
      preview(active.cue, Math.min(cue.end - 1, previewMs))
      label.style.opacity = pose.opacity
      label.style.transform = `translate(${pose.x*13}px,${pose.y*13}px) rotate(${pose.rotation}deg) scale(${pose.sx},${pose.sy})`
      label.style.filter = pose.blur ? `blur(${pose.blur*13}px)` : ''
      label.style.clipPath = pose.reveal < 1 ? `inset(-25% ${(1-pose.reveal)*100}% -25% -10%)` : ''
      if (type === 'arc' || type === 'wave') for (const [index,part] of [...label.children].entries()) {
        const x=index-1
        const y=type==='arc' ? x*x*5-4 : Math.sin(now/280+x)*5
        part.style.transform = `translateY(${y*visibility}px) rotate(${x*13*visibility}deg)`
      }
      active.frame = requestAnimationFrame(draw)
    }
    animation=active
    active.frame=requestAnimationFrame(draw)
  }
  panel.addEventListener('pointerover',event => {
    if (event.pointerType !== 'touch') animate(event.target.closest('[data-cue-motion]'))
  })
  panel.addEventListener('pointerout',event => { if (animation && !animation.card.contains(event.relatedTarget)) stopPreview() })
  panel.addEventListener('focusin',event => { if (event.target.matches(':focus-visible')) animate(event.target.closest('[data-cue-motion]')) })
  panel.addEventListener('focusout',stopPreview)
  return {render,stopPreview}
}
