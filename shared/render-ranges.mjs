// Frame ranges are sorted, disjoint, and use an exclusive end.
export function mergeFrameRanges(windows, frames) {
  const ranges = []
  for (const [start, end] of [...windows].sort((a, b) => a[0] - b[0])) {
    const first = Math.max(0, start)
    const last = Math.min(frames, end)
    if (last <= first) continue
    const previous = ranges.at(-1)
    if (previous && first <= previous[1]) previous[1] = Math.max(previous[1], last)
    else ranges.push([first, last])
  }
  return ranges
}

export function originalFrame(frame, ranges) {
  for (const [start, end] of ranges) {
    if (frame < end - start) return start + frame
    frame -= end - start
  }
  return frame
}

export function restoreFrameTimeline(ranges) {
  let drawn = 0
  return ranges.map(([start, end]) => {
    const shift = start - drawn
    drawn += end - start
    return {shift, until: drawn}
  }).reduceRight((rest, {shift, until}) => rest ? `if(lt(N,${until}),${shift},${rest})` : String(shift), '')
}
