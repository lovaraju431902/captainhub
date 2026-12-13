export const voiceEffects = [
  ['clean','Audio Clean','audio-lines'], ['denoise','Denoise','waveform'],
  ['dereverb','De-reverb','waves'], ['speech','Enhance Speech','mic'],
  ['deess','De-esser','audio-lines'], ['dehum','De-hum','activity'], ['loudness','Loudness','volume-2'],
  ['echo','Echo','waves'], ['doubleTrack','Double tracking','audio-lines'], ['vocalDouble','Vocal doubling','mic'],
  ['warmth','Warmth','volume-2'], ['radio','Radio voice','activity'],
]
export const voiceEffectIds = voiceEffects.map(([id])=>id)
export const hasVoiceEffects = settings => voiceEffects.some(([key])=>settings?.[key])

export function voiceFilters(settings) {
  if(!hasVoiceEffects(settings))return []
  const {clean,denoise,reduction=12,dereverb,speech,deess,dehum,loudness,echo,doubleTrack,vocalDouble,warmth,radio}=settings
  const amount=(name,fallback=50)=>(settings.strength?.[name]??fallback)/100
  const tap=(name,delays,gains)=>amount(name)>0&&`aecho=0.93:0.90:${delays.join('|')}:${gains.map(gain=>(gain*amount(name)).toFixed(3)).join('|')}`
  return [
    clean&&'highpass=f='+Math.round(35+94*amount('clean')),
    dehum&&[50,60,120].map(f=>'equalizer=f='+f+':width_type=h:width=8:g='+(-28*amount('dehum'))).join(','),
    (denoise||clean)&&'afftdn=nr='+(denoise?reduction:Math.max(3,Math.round(16*amount('clean'))))+':nf=-42:tn=1',
    dereverb&&'agate=threshold='+(.018+.034*amount('dereverb')).toFixed(4)+':ratio=3:attack=7:release=130:range='+(.75-.65*amount('dereverb')).toFixed(3)+':detection=rms',
    speech&&'equalizer=f=2750:width_type=o:width=1.6:g='+(8.4*amount('speech')).toFixed(2),
    speech&&'acompressor=threshold=0.1:ratio='+Math.max(1,1+2.4*amount('speech')).toFixed(2)+':attack=12:release=100',
    deess&&'deesser=i='+(amount('deess')*.84).toFixed(2)+':m=0.45:f=0.56',
    warmth&&'equalizer=f=240:width_type=o:width=1.8:g='+(7*amount('warmth')).toFixed(2),
    radio&&'highpass=f='+Math.round(90+520*amount('radio'))+',lowpass=f='+Math.round(9500-6200*amount('radio')),
    echo&&tap('echo',[165,315],[.6,.33]),
    doubleTrack&&tap('doubleTrack',[24],[.56]),
    vocalDouble&&tap('vocalDouble',[43,57],[.44,.20]),
    loudness&&'dynaudnorm=f=250:g=11:p=0.87:m='+(1+12*amount('loudness')).toFixed(1),
  ].filter(Boolean)
}
