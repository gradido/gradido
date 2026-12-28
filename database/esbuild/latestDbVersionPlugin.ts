import fs from 'node:fs'
import type { Plugin } from 'esbuild'
import { latestDbVersion } from '../src/detectLastDBVersion'

// The latest migration as a literal in index.ts: at runtime the migrations folder is not beside the bundle.
// Used by every build that takes the database package from its sources.
export const latestDbVersionPlugin: Plugin = {
  name: 'replace-latest-db-version-import',
  setup(build) {
    build.onLoad({ filter: /database[/\\]src[/\\]index\.ts$/ }, async (args) => {
      let source = await fs.promises.readFile(args.path, 'utf8')
      source = source.replace(
        /import\s*\{\s*latestDbVersion\s*\}\s*from\s*['"][^'"]+['"]/,
        `const latestDbVersion = "${latestDbVersion}";`,
      )
      return { contents: source, loader: 'ts' }
    })
  },
}
