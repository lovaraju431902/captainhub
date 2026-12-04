export function toBase64(bytes) {
  let raw = ''
  for (let i=0;i<bytes.length;i+=8192) raw += String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(raw)
}

export async function localImage(file) {
  if (!file || file.size > 15 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPG, or WebP image up to 15 MB.')
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 960/Math.max(image.width,image.height))
    canvas.width = Math.max(1,Math.round(image.width*scale))
    canvas.height = Math.max(1,Math.round(image.height*scale))
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
    const data = canvas.toDataURL('image/webp',.82)
    if (data.length > 650_000) throw new Error('Choose a smaller image.')
    return {name:file.name.slice(0,100), data}
  } finally { image.close() }
}

export async function localFont(file) {
  if (!file || file.size > 1024 * 1024 || !/\.(ttf|otf|woff2?)$/i.test(file.name)) throw new Error('Choose a TTF, OTF, WOFF, or WOFF2 font up to 1 MB.')
  const bytes = await file.arrayBuffer()
  const id = crypto.randomUUID()
  await new FontFace('Local Caption '+id, bytes).load()
  return {name:file.name.replace(/\.[^.]+$/,'').slice(0,100) || 'Uploaded font',id,data:toBase64(new Uint8Array(bytes))}
}

export async function localSound(file, context, sampleRate) {
  if (!file || file.size > 8*1024*1024) throw new Error('Choose an audio file up to 8 MB.')
  const input = await context.decodeAudioData(await file.arrayBuffer())
  const count = Math.max(1,Math.min(sampleRate*4,Math.floor(input.duration*sampleRate)))
  const renderer = new OfflineAudioContext(1,count,sampleRate)
  const source = renderer.createBufferSource()
  source.buffer = input
  source.connect(renderer.destination)
  source.start()
  const samples = (await renderer.startRendering()).getChannelData(0)
  const buffer = new DataView(new ArrayBuffer(samples.length*2))
  samples.forEach((sample,index) => buffer.setInt16(index*2,Math.max(-1,Math.min(1,sample))*32767,true))
  return {name:file.name.slice(0,100),data:toBase64(new Uint8Array(buffer.buffer))}
}

export function decodeLocalSound(data) {
  const raw = atob(data)
  const buffer = Uint8Array.from(raw,char=>char.charCodeAt(0))
  const view = new DataView(buffer.buffer)
  return Float32Array.from({length:Math.floor(buffer.length/2)},(_,i)=>view.getInt16(i*2,true)/32767)
}
