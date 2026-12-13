import {fileURLToPath} from 'node:url'

export default {distDir:process.env.ASSET_HUB_BUILD_DIR||'.next',outputFileTracingRoot:fileURLToPath(new URL('..',import.meta.url))}
