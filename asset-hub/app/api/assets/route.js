import {catalogFolders,findAsset,encodeAsset,queryAssets} from '../../../lib/catalog.mjs'

export const dynamic='force-dynamic'
export const runtime='nodejs'
const headers={'Cache-Control':'public, max-age=30, stale-while-revalidate=90'}
export function GET(request){
  const params=new URL(request.url).searchParams
  const id=params.get('id')
  if(id){
    const item=encodeAsset(findAsset(id))
    return Response.json(item,{status:item?200:404,headers})
  }
  if(params.has('folders'))return Response.json(catalogFolders(),{headers})
  const num=(name,defaultValue,max)=>Math.max(0,Math.min(max,Number.parseInt(params.get(name),10)||defaultValue))
  return Response.json(queryAssets({q:params.get('q')?.slice(0,220),category:params.get('category'),
    folder:params.get('folder'),emotion:params.get('emotion'),offset:num('offset',0,100000),limit:num('limit',36,72)}),{headers})
}
