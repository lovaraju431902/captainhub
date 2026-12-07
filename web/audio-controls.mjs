export function audioControl(key,label,control,icon,fallback=100) {
  const value=control?.volume ?? fallback
  const muted=Boolean(control?.muted)
  return '<div class="audio-control"><label><span>'+label+'<output>'+value+'%</output></span>'+
    '<input type="range" min="0" max="100" value="'+value+'" data-audio-volume="'+key+'" aria-label="'+label+' volume"></label>'+
    '<button type="button" class="button secondary audio-mute" data-audio-mute="'+key+'" aria-label="'+label+' mute" aria-pressed="'+muted+'" title="'+(muted?'Unmute':'Mute')+' '+label.toLowerCase()+'">'+
    icon(muted?'volume-x':'volume-2')+'</button></div>'
}

export function paintAudioControl(input) {
  input.closest('.audio-control').querySelector('output').textContent=input.value+'%'
}
