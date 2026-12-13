const normalize = text => text.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

// Reuse timing for recognized words and interpolate only between matching anchors.
export function alignCaptionWords(texts, timing, startMs = 0, endMs = 0) {
  const width = timing.length + 1
  const anchors = [[-1, -1]]
  if (texts.length * width <= 12_000_000) {
    const tokens = texts.map(normalize)
    const reference = timing.map(word => normalize(word.text))
    const lcs = new Uint16Array((texts.length + 1) * width)
    for (let i = tokens.length - 1; i >= 0; i--) {
      for (let j = reference.length - 1; j >= 0; j--) {
        const cell = i * width + j
        lcs[cell] = tokens[i] && tokens[i] === reference[j]
          ? 1 + lcs[cell + width + 1] : Math.max(lcs[cell + 1], lcs[cell + width])
      }
    }
    for (let i = 0, j = 0; i < tokens.length && j < reference.length;) {
      if (tokens[i] && tokens[i] === reference[j]) anchors.push([i++, j++])
      else if (lcs[i * width + j + 1] > lcs[(i + 1) * width + j]) j++
      else i++
    }
  }
  anchors.push([texts.length, timing.length])
  const words = []
  const stamp = (text, start, end) => ({ text, startMs: Math.round(start), endMs: Math.max(Math.round(start) + 1, Math.round(end)) })
  for (let a = 1; a < anchors.length; a++) {
    const [left, before] = anchors[a - 1]
    const [right, after] = anchors[a]
    const slots = after - before - 1
    const count = right - left - 1
    const betweenStart = timing[before]?.endMs ?? startMs
    const betweenEnd = Math.max(betweenStart, timing[after]?.startMs ?? endMs)
    const at = (position, end) => {
      if (!slots) return betweenStart + (betweenEnd - betweenStart) * position / count
      const index = position * slots / count
      const slot = Math.max(0, Math.min(slots - 1, end ? Math.ceil(index) - 1 : Math.floor(index)))
      const word = timing[before + 1 + slot]
      return word.startMs + (word.endMs - word.startMs) * (index - slot)
    }
    for (let i = 0; i < count; i++) {
      words.push(stamp(texts[left + 1 + i], at(i, false), at(i + 1, true)))
    }
    if (right < texts.length) words.push(stamp(texts[right], timing[after].startMs, timing[after].endMs))
  }
  return words
}
