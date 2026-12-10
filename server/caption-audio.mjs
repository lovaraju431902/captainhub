import { createWriteStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { decodeSoundPcm, importedSound, soundSampleRate, soundSamples } from '../shared/caption-sounds.mjs'

export async function writeCaptionAudio(file, events, durationMs, signal, localSound) {
  const length = Math.round(durationMs * soundSampleRate / 1000)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + length * 2, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(soundSampleRate, 24)
  header.writeUInt32LE(soundSampleRate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(length * 2, 40)
  const pcm = localSound ? Buffer.from(localSound.data,'base64') : Buffer.alloc(0)
  const localSamples = Float32Array.from({length:Math.floor(pcm.length/2)},(_,index)=>pcm.readInt16LE(index*2)/32767)
  const assets = new Map(await Promise.all([...new Set(events.map(event => event.id).filter(importedSound))].map(async id => [
    id, decodeSoundPcm(await readFile(new URL('../public/caption-audio/' + id + '.pcm', import.meta.url), {signal})),
  ])))
  const clips = events.map(({ id, ms, gain }) => ({
    start: Math.round(ms * soundSampleRate / 1000), samples: id==='local' ? localSamples : assets.get(id) ?? soundSamples(id), gain,
  }))
  function* chunks() {
    yield header
    let first = 0
    for (let start = 0; start < length; start += soundSampleRate) {
      const end = Math.min(length, start + soundSampleRate)
      const mixed = new Float32Array(end - start)
      while (first < clips.length && clips[first].start + clips[first].samples.length <= start) first++
      for (let i = first; i < clips.length && clips[i].start < end; i++) {
        const clip = clips[i]
        for (let sample = Math.max(start, clip.start); sample < Math.min(end, clip.start + clip.samples.length); sample++) {
          mixed[sample - start] += clip.samples[sample - clip.start] * clip.gain
        }
      }
      const pcm = Buffer.allocUnsafe(mixed.length * 2)
      mixed.forEach((sample, i) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 32767), i * 2))
      yield pcm
    }
  }
  await pipeline(Readable.from(chunks()), createWriteStream(file), {signal})
}
