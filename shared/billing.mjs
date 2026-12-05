export const trialCredits = 10
export const creditPacks = [
  {id:'starter',name:'Starter',credits:40,amount:14900},
  {id:'creator',name:'Creator',credits:125,amount:39900},
  {id:'studio',name:'Studio',credits:320,amount:89900},
]
export const renderRates = {'720p':2,'1080p':3,'1440p':5}
export const pricingCards = [
  {id:'free',name:'Free',credits:trialCredits,amount:0,description:'Try a complete captioned reel.'},
  ...creditPacks.map((pack,index)=>({...pack,description:[
    'For occasional reels and short clips.','For creators posting every week.','For higher-volume editing and exports.',
  ][index]})),
]
export const pricingFeatures = pack => [
  `${Math.floor(pack.credits/2)} minutes of AI captions`,
  `${Math.floor(pack.credits/7)} × 1-minute 2K videos with captions`,
  'Caption editor and templates',
  'SRT subtitle downloads',
]
export const creditRules = [
  'Transcription and regeneration · 2 credits per minute',
  'Translation · 1 credit per minute',
  'MP4 exports · 2 / 3 / 5 credits per minute at 720p / 1080p / 2K',
  'Foreground detection · 1 credit per minute',
  'AI reference templates · 1 credit per image',
]
export function jobCredits(type, durationMs, {resolution,target} = {}) {
  const minutes = Math.max(1,Math.ceil(durationMs/60000))
  const rate = {transcribe:target?3:2,translate:1,foreground:1,export:renderRates[resolution] ?? renderRates['1080p']}[type]
  return minutes*(rate ?? 0)
}
