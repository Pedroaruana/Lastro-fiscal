import { build } from 'esbuild'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')

await build({
  entryPoints: [join(root, 'src', 'lambda.ts')],
  outfile: join(root, 'dist', 'lambda', 'index.js'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  minify: true,
  sourcemap: false,
  external: ['pg-native', 'canvas', '@fastify/swagger-ui']
})
console.log('dist/lambda/index.js gerado')
