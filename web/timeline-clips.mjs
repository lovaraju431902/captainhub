const trash = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3m4 0-1 14H6L5 6m5 4v6m4-6v6"/></svg>'

export function clipSlot(style,clip,deleteAttributes,label) {
  return '<div class="timeline-clip-slot" style="'+style+'">'+clip+
    '<button type="button" class="timeline-delete" '+deleteAttributes+' aria-label="'+label+'" title="'+label+'">'+trash+'</button></div>'
}
