import { mkdir, writeFile } from 'node:fs/promises'
import { cpus, platform, release } from 'node:os'
import { join } from 'node:path'
import { chromium, expect } from '@playwright/test'

const [baseURL, directory, label = 'camera'] = process.argv.slice(2)
if (!baseURL || !directory)
  throw new Error(
    'Usage: node scripts/profile-camera.mjs <url> <output directory> [label]',
  )
await mkdir(directory, { recursive: true })
const viewport = { width: 1440, height: 900 }
const browser = await chromium.launch({
  channel: 'chromium',
  args: platform() === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : [],
})
const counts = process.env.PLOTMARK_COUNTS?.split(',').map(Number) ?? [
  19, 500, 2500, 5000, 12500,
]
const stages = []
let renderer
try {
  for (const count of counts) {
    const context = await browser.newContext({
      baseURL,
      viewport,
      colorScheme: 'dark',
    })
    try {
      await context.addInitScript(() => {
        let active
        let frame = performance.now()
        const tick = (time) => {
          if (active) active.gaps.push(time - frame)
          frame = time
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
        const clear = WebGL2RenderingContext.prototype.clear
        WebGL2RenderingContext.prototype.clear = function (mask) {
          if (active) active.paints++
          return clear.call(this, mask)
        }
        window.cameraSample = (start) => {
          if (start) return (active = { gaps: [], paints: 0 })
          const result = active
          active = undefined
          return result
        }
      })
      const page = await context.newPage()
      await page.route('**/plotmark-camera-fixture', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><link rel="icon" href="data:,">',
        }),
      )
      await page.goto('/plotmark-camera-fixture')
      await page.evaluate(
        (steps) =>
          new Promise((done, fail) => {
            const request = indexedDB.open('plotmark', 10)
            request.onupgradeneeded = () => {
              request.result.createObjectStore('tasks', { keyPath: 'id' })
              const growth = request.result.createObjectStore('growth', {
                keyPath: 'taskId',
              })
              for (let i = 0; i < steps; i++)
                growth.add({ taskId: 'camera-' + i })
            }
            request.onsuccess = () => {
              request.result.close()
              done()
            }
            request.onerror = () => fail(request.error)
          }),
        count,
      )
      // A recording starts with the saved garden, after the synthetic setup document.
      let display = page
      let videoContext
      if (
        process.env.PLOTMARK_CAMERA_VIDEO === '1' &&
        count === counts.at(-1)
      ) {
        const state = await context.storageState({ indexedDB: true })
        // Playwright can import the seeded database with its original schema.
        videoContext = await browser.newContext({
          baseURL,
          viewport,
          colorScheme: 'dark',
          storageState: state,
          recordVideo: { dir: directory, size: { width: 1200, height: 750 } },
        })
        display = await videoContext.newPage()
      }
      const measure = display === page
      try {
        const started = Date.now()
        await display.goto('/#/garden')
        const canvas = display.locator('.workspace-garden canvas')
        const scale = display.locator('.world-scale')
        await expect(canvas).toBeVisible({ timeout: 20_000 })
        await expect(scale).toHaveText('Garden')
        const visibleMs = Date.now() - started
        renderer ??= await canvas.evaluate((element) => {
          const gl = element.getContext('webgl2')
          const info = gl.getExtension('WEBGL_debug_renderer_info')
          return info
            ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
            : gl.getParameter(gl.RENDERER)
        })
        const pointer = { x: viewport.width / 2, y: viewport.height / 2 }
        await display.mouse.move(pointer.x, pointer.y)
        const sample = async (name, action) => {
          if (measure) await display.evaluate(() => window.cameraSample(true))
          await action()
          if (!measure) return
          const { gaps, paints } = await display.evaluate(() =>
            window.cameraSample(false),
          )
          gaps.shift()
          gaps.sort((a, b) => a - b)
          const ms = (value) => Number(value.toFixed(1))
          stages.push({
            count,
            name,
            gaps: gaps.length,
            paints,
            p95Ms: ms(gaps[Math.floor(gaps.length * 0.95)] ?? 0),
            maxMs: ms(gaps.at(-1) ?? 0),
            over50Ms: gaps.filter((gap) => gap > 50).length,
            visibleMs,
          })
        }
        await display.waitForTimeout(450)
        await sample('ascend', async () => {
          for (let i = 0; i < 9; i++) {
            await display.mouse.wheel(0, 172)
            await display.waitForTimeout(125)
          }
          await expect(scale).toHaveText('Space')
          await display.waitForTimeout(350)
        })
        await sample('rotate', async () => {
          await display.mouse.down()
          await display.mouse.move(pointer.x + 150, pointer.y + 22, {
            steps: 16,
          })
          await display.mouse.move(pointer.x, pointer.y, { steps: 16 })
          await display.mouse.up()
          await display.waitForTimeout(260)
        })
        await sample('descend', async () => {
          if (count >= 1000) {
            await display
              .getByRole('combobox', { name: 'Forest region' })
              .selectOption('highland')
            await expect(scale).toHaveText('Garden')
          } else {
            for (let i = 0; i < 9; i++) {
              await display.mouse.wheel(0, -172)
              await display.waitForTimeout(95)
            }
            await expect(scale).toHaveText('Garden')
          }
          await display.waitForTimeout(350)
        })
        await display
          .getByRole('button', { name: 'Reset view', exact: true })
          .click()
        await expect(scale).toHaveText('Garden')
        if (videoContext) await display.waitForTimeout(500)
        if (measure && [500, 2500, 5000].includes(count)) {
          await display.goto('/#/garden?region=overview')
          await expect(scale).toHaveText('Regions')
          await display.screenshot({
            path: join(directory, label + '-regions-' + count + '.png'),
          })
        }
      } finally {
        if (videoContext) {
          const video = display.video()
          await videoContext.close()
          await video.saveAs(join(directory, label + '-round-trip.webm'))
          await video.delete()
        }
      }
    } finally {
      await context.close()
    }
  }
  const result = {
    browser: browser.version(),
    os: release(),
    cpu: cpus()[0].model,
    renderer,
    viewport,
    stages,
  }
  if (stages.length)
    await writeFile(
      join(directory, label + '.json'),
      JSON.stringify(result, null, 2) + '\n',
    )
  console.log(JSON.stringify(result))
} finally {
  await browser.close()
}
