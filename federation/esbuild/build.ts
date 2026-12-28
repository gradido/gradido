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
  entryNames: '[name]',
  // legalComments: 'inline',
  // The workspace packages from their sources, not their CJS builds: a build's require('elysia')
  // and this code's import would bundle two copies of elysia, and a status() of the one fails the
  // instanceof checks of the other.
  conditions: ['source'],
  loader: { '.png': 'binary' },
  external: ['email-templates', 'shared-native'],
  plugins: [latestDbVersionPlugin, esbuildDecorators()],
  minify: true,
  sourcemap: true,
})