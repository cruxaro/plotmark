import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import vercel from './vercel.json' with { type: 'json' }

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'plotmark-offline',
      apply: 'build',
      generateBundle: {
        order: 'post',
        handler(_options, bundle) {
          const worker = readFileSync(
            new URL('./src/offline-worker.js', import.meta.url),
            'utf8',
          )
          const files = Object.keys(bundle).sort()
          const version = createHash('sha256')
            .update(worker)
            .update(files.join('\n'))
            .update(
              String(
                bundle['index.html'] && 'source' in bundle['index.html']
                  ? bundle['index.html'].source
                  : '',
              ),
            )
            .digest('hex')
            .slice(0, 16)
          this.emitFile({
            type: 'asset',
            fileName: 'offline-worker.js',
            source: worker.replace(
              '/* build manifest */ null',
              `{
          cacheName: self.registration.scope + 'plotmark-${version}',
          files: ${JSON.stringify(files)}
        }`,
            ),
          })
        },
      },
    },
  ],
  preview: {
    headers: Object.fromEntries(
      vercel.headers[0].headers.map(({ key, value }) => [key, value]),
    ),
  },
  test: { include: ['tests/*.test.ts'] },
})
