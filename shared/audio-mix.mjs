export const audioChannels = [
  ['master','Final audio'],
  ['original','Original audio'],
  ['video','Video clips'],
  ['effects','Sound effects'],
  ['music','Background music'],
]

export const audioGain = (control, fallback = 100) => control?.muted ? 0 : (control?.volume ?? fallback) / 100
