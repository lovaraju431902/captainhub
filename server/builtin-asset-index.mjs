import {createHash} from 'node:crypto'
import {readdir,readFile,stat} from 'node:fs/promises'
import path from 'node:path'

const prefix = 'captainhub/builtin/v1'
export const mime = {'.ttf':'font/ttf','.otf':'font/otf','.woff':'font/woff','.woff2':'font/woff2','.mp4':'video/mp4',
  '.webm':'video/webm','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.wav':'audio/wav',
  '.svg':'image/svg+xml','.pcm':'application/octet-stream','.json':'application/json'}

export async function buildBuiltinIndex(root) {
  const files = {}
  for (const [directory,route] of [['fonts','/builtin-fonts/'],['public','/']]) {
    const folder = path.join(root,directory)
    for (const entry of await readdir(folder,{recursive:true,withFileTypes:true})) {
      const type = mime[path.extname(entry.name).toLowerCase()]
      if (!type) continue
      const file = path.join(entry.parentPath,entry.name)
      if (!entry.isFile() && !(entry.isSymbolicLink() && (await stat(file)).isFile())) continue
      const name = path.relative(folder,file).split(path.sep).join('/')
      const digest = createHash('sha256').update(await readFile(file)).digest('hex').slice(0,24)
      files[route+name] = {file:directory+'/'+name,type,key:[prefix,directory,digest,name].join('/')}
    }
  }
  const version = createHash('sha256').update(Object.values(files).map(entry=>entry.key).sort().join('\n')).digest('hex')
  return {files,manifest:prefix+'/manifests/'+version+'.json'}
}
