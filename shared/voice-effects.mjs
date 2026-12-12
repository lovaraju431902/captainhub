export const voiceEffects = [
  ['clean','Audio Clean','audio-lines'], ['denoise','Denoise','waveform'],
  ['dereverb','De-reverb','waves'], ['speech','Enhance Speech','mic'],
  ['deess','De-esser','audio-lines'], ['dehum','De-hum','activity'], ['loudness','Loudness','volume-2'],
]
export const hasVoiceEffects = settings => voiceEffects.some(([key])=>settings?.[key])

export function voiceFilters(settings) {
  if(!hasVoiceEffects(settings))return []
  const {clean,denoise,reduction=12,dereverb,speech,deess,dehum,loudness}=settings
  return [
    clean&&'highpass=f=82',
    dehum&&'bandreject=f=50:width_type=h:width=7',
    dehum&&'bandreject=f=60:width_type=h:width=7',
    dehum&&'bandreject=f=120:width_type=h:width=10',
    (denoise||clean)&&`afftdn=nr=${denoise?reduction:8}:nf=-42:tn=1`,
    dereverb&&'agate=threshold=0.036:ratio=3:attack=7:release=130:range=0.20:detection=rms',
    speech&&'equalizer=f=2750:width_type=o:width=1.6:g=4.2',
    speech&&'acompressor=threshold=0.1:ratio=2.2:attack=12:release=100:makeup=1.35',
    deess&&'deesser=i=0.42:m=0.45:f=0.56',
    loudness&&'dynaudnorm=f=250:g=11:p=0.87:m=7',
  ].filter(Boolean)
}
