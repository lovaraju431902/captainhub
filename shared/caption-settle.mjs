const unit = value => Math.min(1, Math.max(0, value))
const ease = value => {
  const t = unit(value)
  return t ** 3 * (10 + t * (6 * t - 15))
}
const settled = Object.freeze({ opacity: 1, y: 0, scale: 1 })
export const captionRenderFps = 60

export function captionSettle(frame, start, end, fps, { enter, exit, subtle = false }) {
  if (!enter && !exit) return settled
  const span = Math.max(1, end - start)
  const head = enter ? ease((frame - start + .5) / Math.min(fps * .34, span * .44)) : 1
  const tail = exit ? ease((end - frame - .5) / Math.min(fps * .23, span * .32)) : 1
  if (head === 1 && tail === 1) return settled
  return {
    opacity: ease(Math.min(head, tail) * 1.35),
    y: ((1 - head) - (1 - tail) * .45) * (subtle ? .18 : .42),
    scale: 1 - (1 - head) * (subtle ? .018 : .045) - (1 - tail) * .016,
  }
}
