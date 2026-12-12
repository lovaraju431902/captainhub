import {publishBuiltins} from '../server/builtin-assets.mjs'

console.log(await publishBuiltins({configureCors:process.argv.includes('--configure-cors')}))
