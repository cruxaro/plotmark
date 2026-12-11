import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { cpus, platform, release, tmpdir, totalmem } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium, devices, expect } from '@playwright/test'

const baseURL = process.argv[2]
const target = process.argv[3]
if (!baseURL || !target)
  throw new Error(
    'Usage: node scripts/capture-release.mjs <base URL> <output directory>',
  )
const output = resolve(target)
await mkdir(output, { recursive: true })
const desktop = { width: 1440, height: 900 }
const phone = {
  ...devices['Pixel 7'],
  viewport: { width: 375, height: 812 },
  deviceScaleFactor: 2,
}
const launch = {
  channel: 'chromium',
  args: ['--enable-gpu', '--use-angle=metal'],
}
const browser = await chromium.launch(launch)
const zoom = (page) =>
  page.getByRole('button', { name: 'Zoom out', exact: true })

async function seed(page, count) {
  await page.goto('/IBM-Plex-Sans-OFL.txt')
  await page.evaluate(
    (steps) =>
      new Promise((done, fail) => {
        const open = indexedDB.open('plotmark', 10)
        open.onerror = () => fail(open.error)
        open.onupgradeneeded = () => {
          const database = open.result
          database.createObjectStore('tasks', { keyPath: 'id' })
          const growth = database.createObjectStore('growth', {
            keyPath: 'taskId',
          })
          for (let i = 0; i < steps; i++) growth.add({ taskId: 'sample-' + i })
        }
        open.onsuccess = () => {
          open.result.close()
          done()
        }
      }),
    count,
  )
}

async function garden(page, route = '/#/garden') {
  await page.goto(route)
  await expect(zoom(page)).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.workspace-garden canvas')).toBeVisible()
}

async function stage(page, name) {
  await expect(page.locator('.world-scale')).toHaveText(name)
}

async function pushZoom(page, count) {
  for (let i = 0; i < count; i++) await zoom(page).click()
}

async function image(page, name) {
  await page.screenshot({ path: join(output, name + '.png') })
}

async function captureDevice(name, options) {
  const context = await browser.newContext({
    baseURL,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    ...options,
  })
  try {
    const page = await context.newPage()
    await seed(page, 10_000)
    await garden(page)
    await stage(page, 'Garden')
    await image(page, name + '-garden')
    await pushZoom(page, 4)
    await stage(page, 'Regions')
    await image(page, name + '-region')
    await pushZoom(page, 2)
    await stage(page, 'Orbit')
    await image(page, name + '-globe')
    await pushZoom(page, 3)
    await stage(page, 'Space')
    await image(page, name + '-space')
  } finally {
    await context.close()
  }
}

async function captureProgression() {
  for (const count of [6, 100, 250, 500, 1000, 2500, 5000, 10_000, 12_500]) {
    const context = await browser.newContext({
      baseURL,
      viewport: desktop,
      colorScheme: 'dark',
      reducedMotion: 'reduce',
    })
    try {
      const page = await context.newPage()
      await seed(page, count)
      await garden(page, count < 18 ? '/#/garden' : '/#/garden?region=overview')
      await stage(page, count < 18 ? 'Garden' : 'Regions')
      await image(page, 'progression-' + String(count).padStart(5, '0'))
    } finally {
      await context.close()
    }
  }
}

async function captureVideo() {
  const size = { width: 1200, height: 750 }
  const context = await browser.newContext({
    baseURL,
    viewport: size,
    colorScheme: 'dark',
    recordVideo: { dir: output, size },
  })
  const page = await context.newPage()
  const video = page.video()
  try {
    await seed(page, 10_000)
    await garden(page)
    await stage(page, 'Garden')
    await page.waitForTimeout(800)
    for (const [clicks, label] of [
      [1, 'Forest'],
      [1, 'Valley'],
      [2, 'Regions'],
      [2, 'Orbit'],
      [3, 'Space'],
    ]) {
      await pushZoom(page, clicks)
      await stage(page, label)
      await page.waitForTimeout(950)
    }
    await page.getByRole('button', { name: 'Reset view' }).click()
    await stage(page, 'Garden')
    await page.waitForTimeout(500)
  } finally {
    await context.close()
  }
  await video.saveAs(join(output, 'garden-to-space.webm'))
  await video.delete()
}

async function benchmark() {
  const context = await browser.newContext({
    baseURL,
    viewport: desktop,
    colorScheme: 'dark',
  })
  try {
    await context.addInitScript(() => {
      const methods = [
        'drawElements',
        'drawArrays',
        'drawElementsInstanced',
        'drawArraysInstanced',
      ]
      let samples = []
      let lastTime = null
      for (const name of methods) {
        const draw = WebGL2RenderingContext.prototype[name]
        WebGL2RenderingContext.prototype[name] = function (...args) {
          const time = document.timeline.currentTime
          if (lastTime !== time) {
            lastTime = time
            samples.push({ at: performance.now(), draws: 0 })
          }
          samples.at(-1).draws++
          return draw.apply(this, args)
        }
      }
      window.plotmarkFrameProbe = (clear = false) => {
        if (clear) {
          lastTime = null
          samples = []
        }
        return samples
      }
    })
    const page = await context.newPage()
    await seed(page, 10_000)
    const session = await context.newCDPSession(page)
    await session.send('Performance.enable')
    const time = Date.now()
    await garden(page)
    const firstCanvasMs = Date.now() - time
    const renderer = await page
      .locator('.workspace-garden canvas')
      .evaluate((canvas) => {
        const gl = canvas.getContext('webgl2')
        const info = gl.getExtension('WEBGL_debug_renderer_info')
        return info
          ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
          : gl.getParameter(gl.RENDERER)
      })
    const samples = []
    for (const [name, clicks] of [
      ['Garden', 0],
      ['Regions', 4],
      ['Orbit', 2],
      ['Space', 3],
    ]) {
      await pushZoom(page, clicks)
      await stage(page, name)
      await page.waitForTimeout(900)
      await page.evaluate(() => window.plotmarkFrameProbe(true))
      await page.waitForTimeout(5000)
      const frames = await page.evaluate(() => window.plotmarkFrameProbe())
      const gaps = frames
        .slice(1)
        .map(({ at }, i) => at - frames[i].at)
        .sort((a, b) => a - b)
      const draws = frames.map(({ draws }) => draws).sort((a, b) => a - b)
      const heap = (await session.send('Performance.getMetrics')).metrics.find(
        ({ name }) => name === 'JSHeapUsedSize',
      )
      const canvas = await page
        .locator('.workspace-garden canvas')
        .evaluate(({ width, height }) => ({ width, height }))
      assert.ok(frames.length > 30, name + ' did not sustain an animated scene')
      samples.push({
        name,
        frames: frames.length,
        seconds: 5,
        fps: frames.length / 5,
        p95FrameGapMs: Number(gaps[Math.floor(gaps.length * 0.95)].toFixed(1)),
        medianDraws: draws[Math.floor(draws.length / 2)],
        jsHeapMiB: Number((heap.value / 1048576).toFixed(1)),
        canvas,
      })
    }
    await page.getByRole('button', { name: 'Reset view' }).click()
    await stage(page, 'Garden')
    await page.waitForTimeout(800)
    await session.send('HeapProfiler.collectGarbage')
    const settled = (await session.send('Performance.getMetrics')).metrics.find(
      ({ name }) => name === 'JSHeapUsedSize',
    )
    return {
      platform: platform(),
      osRelease: release(),
      cpu: cpus()[0].model,
      ramGiB: totalmem() / 1073741824,
      browser: browser.version(),
      viewport: desktop,
      renderer,
      firstCanvasMs,
      progress: 10_000,
      samples,
      jsHeapAfterResetAndGcMiB: Number((settled.value / 1048576).toFixed(1)),
    }
  } finally {
    await context.close()
  }
}

async function restart() {
  const profile = await mkdtemp(join(tmpdir(), 'plotmark-restart-'))
  let context
  try {
    context = await chromium.launchPersistentContext(profile, {
      ...launch,
      baseURL,
    })
    let page = context.pages()[0]
    await page.goto('/')
    const draft = page.getByRole('textbox', { name: 'New task title' })
    await expect(
      page.getByRole('button', { name: 'Add', exact: true }),
    ).toBeEnabled()
    await draft.fill('Check the seed bank')
    await draft.press('Enter')
    await page
      .getByRole('button', { name: 'Complete Check the seed bank' })
      .click()
    await expect(page.getByText(/Task completed/)).toBeVisible()
    await context.close()
    context = await chromium.launchPersistentContext(profile, {
      ...launch,
      baseURL,
    })
    page = context.pages()[0]
    await page.goto('/#/garden')
    await expect(
      page.getByRole('meter', { name: 'Growth in this bed' }),
    ).toHaveAttribute('aria-valuenow', '1')
    await page.getByRole('link', { name: 'Tasks' }).click()
    await page.getByRole('button', { name: 'Completed', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Reopen Check the seed bank' }),
    ).toBeVisible()
  } finally {
    await context?.close()
    await rm(profile, { recursive: true, force: true })
  }
}

try {
  if (process.env.PLOTMARK_CAPTURE !== 'media') {
    const metrics = await benchmark()
    await restart()
    await writeFile(
      join(output, 'performance.json'),
      JSON.stringify({ ...metrics, restartPersistence: 'passed' }, null, 2) +
        '\n',
    )
    console.log(JSON.stringify(metrics))
  }
  if (process.env.PLOTMARK_CAPTURE !== 'benchmark') {
    await captureDevice('desktop', { viewport: desktop })
    await captureDevice('mobile', phone)
    await captureProgression()
    await captureVideo()
  }
} finally {
  await browser.close()
}
