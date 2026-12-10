const rgb = value => /^#[\da-f]{6}([\da-f]{2})?$/i.test(value || '') ?
  [1, 3, 5].map(index => parseInt(value.slice(index, index + 2), 16)) : null
const lightness = ([r, g, b]) => (Math.max(r, g, b) + Math.min(r, g, b)) / 510

// Keep each stop's tonal distance from the base shade, including specular highlights.
export function recolorTemplatePaint(row, color, field = 'gradient') {
  const target = rgb(color)
  const palette = row[field]
  const reference = palette?.map(rgb).filter(Boolean)
  if (!target || !reference?.length) return {[field === 'gradient' ? 'color' : 'plate']: color}
  const levels = reference.map(lightness).sort((a,b) => a-b)
  const midpoint = levels[Math.floor((levels.length - 1) / 2)]
  const tint = original => {
    const channels = rgb(original)
    if (!channels) return original
    const shift = lightness(channels) - midpoint
    const strength = Math.min(1, Math.abs(shift) / Math.max(.13, shift < 0 ? midpoint : 1-midpoint))
    return '#' + target.map(channel => Math.round(channel*(1-strength) + (shift > 0 ? 255*strength : 0))
      .toString(16).padStart(2,'0')).join('') + original.slice(7)
  }
  const result = {[field]: palette.map(tint), [field === 'gradient' ? 'color' : 'plate']: color}
  if (field === 'gradient') {
    for (const key of ['depth','stroke','glow','echo']) {
      if (rgb(row[key])) result[key] = tint(row[key])
    }
  }
  return result
}
