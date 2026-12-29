import { build } from 'esbuild'
import { readdirSync } from 'node:fs'
const entryPoints = ['lib', 'controllers'].flatMap(dir => readdirSync('src/' + dir).filter(f => f.endsWith('.ts')).map(f => 'src/' + dir + '/' + f))
await build({
  entryPoints, platform: 'browser', format: 'esm', bundle: true, packages: 'external', splitting: true,
  outdir: '.runtime', target: 'es2022', metafile: true
})
