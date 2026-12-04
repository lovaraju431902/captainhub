const preference = matchMedia('(prefers-reduced-motion: reduce)')
const cards = new Map()
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const card = cards.get(entry.target)
    if (card) {
      card.visible = entry.isIntersecting
      card.update(card.visible && !preference.matches)
    }
  }
}, { threshold:.12 })
preference.addEventListener('change', () => {
  for (const card of cards.values()) card.update(card.visible && !preference.matches)
})

export function observePreview(element, update) {
  cards.set(element, { update, visible:false })
  observer.observe(element)
  return () => {
    observer.unobserve(element)
    cards.delete(element)
  }
}
