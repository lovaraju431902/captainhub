import {importManifest} from '../lib/catalog.mjs'

if(!process.argv[2])throw new Error('Pass the path to a JSON manifest.')
console.log('Imported '+importManifest(process.argv[2])+' assets.')
