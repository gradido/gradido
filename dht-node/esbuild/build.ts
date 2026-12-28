import { esbuildDecorators } from '@anatine/esbuild-decorators'
import { latestDbVersionPlugin } from 'database/esbuild/latestDbVersionPlugin'
import { build } from 'esbuild'

build({
  entryPoints: ['src/index.ts'],
  outdir: 'build',
  platform: 'node',
  target: 'node24.21.0',
  bundle: true,
  keepNames: true,
  // legalComments: 'inline',
  // The workspace packages from their sources, not their CJS builds, as backend and federation
  conditions: ['source'],
  loader: { '.png': 'binary' },
  external: ['dht-rpc', 'sodium-universal', 'shared-native'],
  plugins: [latestDbVersionPlugin, esbuildDecorators()],
  minify: true,
  sourcemap: true,
})
