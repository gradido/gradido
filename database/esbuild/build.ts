import { build } from 'esbuild'
import { latestDbVersionPlugin } from './latestDbVersionPlugin'

build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  target: 'node24.21.0',
  platform: 'node',
  packages: 'external',
  outdir: './build',
  sourcemap: true,
  plugins: [latestDbVersionPlugin],
})
