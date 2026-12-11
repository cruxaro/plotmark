import { expect, test, type Page } from '@playwright/test'

async function seedLegacyGarden(page: Page, count: number, reopenable = false) {
  await page.goto('/IBM-Plex-Sans-OFL.txt')
  await page.evaluate(
    ({ count, reopenable }) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('plotmark', 10)
        request.onerror = () => reject(request.error)
        request.onupgradeneeded = () => {
          const db = request.result
          const tasks = db.createObjectStore('tasks', { keyPath: 'id' })
          const growth = db.createObjectStore('growth', { keyPath: 'taskId' })
          for (let index = 0; index < count; index++)
            growth.add({ taskId: 'legacy-' + index })
          if (reopenable) {
            tasks.add({
              id: 'legacy-0',
              title: 'Check the valley path',
              dueDate: '2026-12-08',
              createdAt: 10,
              completion: { at: 11, token: 'legacy' },
            })
          }
        }
        request.onsuccess = () => {
          request.result.close()
          resolve()
        }
      }),
    { count, reopenable },
  )
}

async function useStillView(page: Page) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof getContext>
    ) {
      if (args[0] === 'webgl2') return null
      return Reflect.apply(getContext, this, args)
    } as typeof getContext
  })
}

const journeyButton = (page: Page) =>
  page.getByRole('button', { name: 'Journey', exact: true })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Journey' })

test('Journey opens at the current stage and previews future growth without changing the garden', async ({
  page,
  isMobile,
  browserName,
}) => {
  await page.setViewportSize({ width: isMobile ? 320 : 1440, height: 940 })
  await useStillView(page)
  const rendererRequests: string[] = []
  page.on('request', (request) => {
    if (/\/garden-renderer-[^/]+\.js$/.test(request.url()))
      rendererRequests.push(request.url())
  })
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'No open tasks' }),
  ).toBeVisible()
  expect(rendererRequests).toEqual([])
  for (const title of ['Tasks', 'Garden', 'Progress'])
    await expect(
      page
        .getByRole('navigation', { name: 'Workspace' })
        .getByRole('link', { name: title, exact: true }),
    ).toBeInViewport()
  await expect(journeyButton(page)).toBeInViewport()
  await journeyButton(page).click()
  const journey = sheet(page)
  await expect(
    journey.getByRole('heading', { name: 'Bare Bed', exact: true }),
  ).toBeVisible()

  if (isMobile && browserName === 'chromium') {
    const cd = await page.context().newCDPSession(page)
    const preview = journey.locator('.journey-preview')
    await preview.scrollIntoViewIfNeeded()
    const box = (await preview.boundingBox())!
    const point = (x: number) => [{ x: box.x + x, y: box.y + box.height / 2 }]
    await cd.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: point(211),
    })
    await cd.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(147),
    })
    await cd.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(62),
    })
    await cd.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    })
    await cd.detach()
  } else {
    await journey.getByRole('button', { name: 'Next stage' }).click()
  }
  await expect(
    journey.getByRole('heading', { name: 'First Sprout', exact: true }),
  ).toBeVisible()
  await expect(journey.getByText('Ahead', { exact: true })).toBeVisible()
  await expect(journey.getByRole('button', { name: 'Visit' })).toHaveCount(0)
  if (isMobile)
    await journey
      .getByLabel('Jump to a stage')
      .selectOption({ label: 'Ancient Forest · 5,000' })
  else
    await journey.getByRole('button', { name: 'Ancient Forest 5,000' }).click()
  await expect(
    journey.getByRole('heading', { name: 'Ancient Forest', exact: true }),
  ).toBeVisible()
  await expect(
    journey.getByRole('img', { name: 'Forest overview' }),
  ).toBeVisible()
  await expect.poll(() => rendererRequests.length).toBe(1)
  await page.keyboard.press('Escape')
  await expect(journey).toHaveCount(0)
  await expect(journeyButton(page)).toBeFocused()
  await page.getByRole('link', { name: 'Garden', exact: true }).click()
  await expect(
    page.getByRole('meter', { name: 'Growth in this bed' }),
  ).toHaveAttribute('aria-valuenow', '0')
})

for (const [count, stage, region, earlierRegions] of [
  [500, 'Deep Woods', 'deep-woods', 4],
  [1000, 'Highland Forest', 'highland', 5],
  [2500, 'Old-Growth Valley', 'old-growth', 6],
  [5000, 'Ancient Forest', 'ancient', 7],
  [10005, 'Beyond the Ridge', 'beyond', 8],
] as const) {
  test(`restores and visits earned regions at ${count} contributions`, async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 812 })
    await useStillView(page)
    await seedLegacyGarden(page, count)
    await page.goto('/#/garden?region=overview')
    await expect(
      page.getByRole('img', { name: 'Forest overview' }),
    ).toHaveAccessibleDescription(
      `${(count - 18).toLocaleString('en-US')} trees across ${earlierRegions} regions.`,
    )
    await page.reload()
    await expect(
      page.getByRole('img', { name: 'Forest overview' }),
    ).toBeVisible()
    await journeyButton(page).click()
    const journey = sheet(page)
    await expect(
      journey.getByRole('heading', { name: stage, exact: true }),
    ).toBeVisible()
    await expect(journey.getByText('Current', { exact: true })).toBeVisible()
    await journey.getByRole('button', { name: 'Visit' }).click()
    await expect(page).toHaveURL(new RegExp('region=' + region))
    const picker = page.getByLabel('Forest region')
    await expect(picker).toHaveValue(region)
    await picker.selectOption('trailhead')
    await expect(
      page.getByRole('img', { name: 'River valley, Grove 1' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Trailhead', exact: true }).click()
    await expect(
      page.getByRole('img', { name: 'Trailhead clearing' }),
    ).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  })
}

test('reopening subtracts a region and Progress opens the forest and Journey at the recorded total', async ({
  page,
}) => {
  await useStillView(page)
  await page.clock.setFixedTime(new Date('2026-12-08T18:00:00Z'))
  await seedLegacyGarden(page, 2500, true)
  await page.goto('/')
  await page.getByRole('button', { name: 'Completed', exact: true }).click()
  const reopen = page.getByRole('button', {
    name: 'Reopen Check the valley path',
  })
  await expect(reopen).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-12-09T18:00:00Z'))
  await reopen.click()
  await expect(reopen).toHaveCount(0)
  await page.reload()
  await page.getByRole('link', { name: 'Garden', exact: true }).click()
  await expect(
    page.getByLabel('Forest region').locator('option[value="old-growth"]'),
  ).toHaveCount(0)
  await page.getByRole('link', { name: 'Progress', exact: true }).click()
  await page
    .getByRole('button', { name: /Dec 8, 2026, 2500 growth steps/ })
    .focus()
  await page.getByRole('link', { name: 'View in Garden' }).click()
  await expect(
    page.getByLabel('Forest region').locator('option[value="old-growth"]'),
  ).toHaveCount(1)
  await journeyButton(page).click()
  const journey = sheet(page)
  await expect(
    journey.getByRole('heading', { name: 'Old-Growth Valley', exact: true }),
  ).toBeVisible()
  await journey.getByRole('button', { name: 'Visit' }).click()
  await expect(page).toHaveURL(/region=old-growth&state=\d+&date=2026-12-08/)
  await page.getByRole('button', { name: 'Return to live' }).click()
  await expect(
    page.getByLabel('Forest region').locator('option[value="old-growth"]'),
  ).toHaveCount(0)
  await journeyButton(page).click()
  await expect(
    journey.getByRole('heading', { name: 'Highland Forest', exact: true }),
  ).toBeVisible()
})

test('opens a full-screen world, reaches the globe with keys and restores the selected landscape', async ({
  page,
  context,
  isMobile,
  browserName,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 760 })
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  await seedLegacyGarden(page, 10005)
  await page.goto('/#/garden')
  await expect(
    page.getByRole('img', { name: 'River valley, Grove 1' }),
  ).toBeVisible()
  const viewport = await page.evaluate(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }))
  await expect(page.locator('.garden-image')).toHaveJSProperty(
    'clientWidth',
    viewport.width,
  )
  await expect(page.locator('.garden-image')).toHaveJSProperty(
    'clientHeight',
    viewport.height,
  )
  for (const name of ['Search tasks', 'Journey', 'Appearance']) {
    await expect(page.getByLabel(name, { exact: true })).toBeInViewport({
      ratio: 1,
    })
  }

  const canvas = page.locator('.workspace-garden canvas')
  if (browserName !== 'chromium') {
    await expect(page.locator('.world-scale, .garden-fallback')).toBeVisible()
    if (!(await canvas.count())) return
  }
  await expect(canvas).toBeVisible()
  const zoom = page.getByRole('button', { name: 'Zoom out', exact: true })
  await zoom.focus()
  for (let i = 0; i < 5; i++) await page.keyboard.press('Enter')
  await expect(page.getByRole('img', { name: 'World globe' })).toBeVisible()
  await journeyButton(page).click()
  await expect(
    sheet(page).getByRole('heading', { name: 'Beyond the Ridge', exact: true }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(journeyButton(page)).toBeFocused()
  await expect(page.getByRole('img', { name: 'World globe' })).toBeVisible()
  for (let i = 0; i < 3; i++) await zoom.click()
  await expect(
    page.getByRole('img', { name: 'Planet, moon and stars' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect(page.getByRole('img', { name: 'World globe' })).toBeVisible()
  await zoom.click()
  await expect(
    page.getByRole('img', { name: 'Planet, moon and stars' }),
  ).toBeVisible()
  await page.getByLabel('Forest region').selectOption('highland')
  await expect(
    page.getByRole('img', { name: 'River valley, Grove 41' }),
  ).toBeVisible()
  const { width, height } = (await canvas.boundingBox())!
  const frame = () =>
    page.screenshot({
      clip: { x: width / 2 - 60, y: height / 2 - 24, width: 120, height: 48 },
    })
  const color = await frame()
  await page.getByLabel('Appearance', { exact: true }).click()
  await page.getByRole('button', { name: 'light', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-appearance', 'light')
  expect((await frame()).equals(color)).toBe(true)

  await page.setViewportSize({ width: 780, height: 350 })
  await expect
    .poll(() =>
      canvas.evaluate(
        (element) =>
          element.clientWidth === window.innerWidth &&
          element.clientHeight === window.innerHeight,
      ),
    )
    .toBe(true)
  await expect(
    page.getByRole('button', { name: 'Reset view' }),
  ).toBeInViewport()
  if (browserName === 'chromium' && isMobile) {
    await page.setViewportSize({ width: 320, height: 760 })
    await expect(
      page.getByRole('button', { name: 'Reset view' }),
    ).toBeInViewport()
    await page.getByRole('button', { name: 'Reset view' }).click()
    for (let i = 0; i < 4; i++) await zoom.click()
    const scale = page.locator('.world-scale')
    await expect(scale).toHaveText('Regions')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const session = await context.newCDPSession(page)
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      x: number[],
    ) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x.map((point, id) => ({ x: point, y: 320, id })),
      })
    await touch('touchStart', [45, 275])
    await touch('touchMove', [86, 234])
    await expect(scale).toHaveText('Orbit')
    await touch('touchMove', [45, 275])
    await expect(scale).toHaveText('Regions')
    await touch('touchEnd', [])
    await page.setViewportSize({ width: 320, height: 620 })
    await expect(scale).toHaveText('Regions')
    await expect(zoom).toBeInViewport()
  }
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-appearance', 'light')
  await expect(
    page.getByRole('img', { name: 'River valley, Grove 1' }),
  ).toBeVisible()
})

test('earns a cottage in Tasks, visits it once and keeps older saves accurate', async ({
  page,
}) => {
  await useStillView(page)
  await seedLegacyGarden(page, 23)
  await page.goto('/')
  const title = page.getByRole('textbox', { name: 'New task title' })
  await title.fill('Finish the path')
  await title.press('Enter')
  await page
    .getByRole('button', { name: 'Complete Finish the path', exact: true })
    .click()
  await expect(page.locator('.feedback')).toContainText('Wood cottage')
  await expect(
    page.getByRole('heading', { name: 'Tasks', exact: true }),
  ).toBeVisible()
  await page.locator('.feedback').getByRole('link', { name: 'Visit' }).click()
  await expect(page.locator('.forest-place')).toHaveText('Wood cottage')
  await expect(page.locator('.world-arrival')).toHaveText(
    'Wood cottage arrived.',
  )
  await page.reload()
  await expect(page.locator('.forest-place')).toHaveText('Wood cottage')
  await expect(page.locator('.world-arrival')).toHaveCount(0)
  await page.getByRole('button', { name: 'Previous state' }).click()
  await expect(page.getByText('Recorded state', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Previous state' }).click()
  await expect(page.getByText('Starting state', { exact: true })).toBeVisible()
  await page.getByText('Field guide', { exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Visit Wood cottage', exact: true }),
  ).toHaveCount(0)
  await page.getByText('Field guide', { exact: true }).click()
  await page.getByRole('button', { name: 'Return to live' }).click()
  await page.getByRole('link', { name: 'Tasks', exact: true }).click()
  await page.getByRole('button', { name: 'Completed', exact: true }).click()
  await page
    .getByRole('button', { name: 'Reopen Finish the path', exact: true })
    .click()
  await page.goto('/#/garden?region=site:cottage')
  await expect(page.locator('.garden-total')).toHaveText('23 contributions')
  await expect(page.locator('.forest-place')).toHaveText('Grove 1')
})

test('finds farm residents and distant wildlife without duplicates', async ({
  page,
}) => {
  await useStillView(page)
  await seedLegacyGarden(page, 5000)
  await page.goto('/#/garden?region=site:tractor')
  await expect(page.locator('.forest-place')).toHaveText(
    'Tractor and planted rows',
  )
  await expect(page.locator('.garden-fallback')).toBeVisible()
  await expect(page.locator('.forest-caption')).toContainText(
    'Hens, Sheep, Cows',
  )
  const sound = page.getByRole('button', { name: 'Ambient sound' })
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  for (const [name, grove] of [
    ['River dolphin', 31],
    ['Eagle', 41],
    ['Octopus', 104],
    ['Lions', 208],
  ] as const) {
    await page.getByText('Field guide', { exact: true }).click()
    const visit = page.getByRole('button', {
      name: `Visit ${name}, Grove ${grove}`,
      exact: true,
    })
    await expect(visit).toHaveCount(1)
    await visit.click()
    await expect(page.locator('.forest-place')).toHaveText(name)
  }
})

test('reveals and then withdraws a dated territory band without moving Trailhead', async ({
  page,
}) => {
  await useStillView(page)
  await seedLegacyGarden(page, 99)
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'No open tasks' }),
  ).toBeVisible()
  const title = page.getByRole('textbox', { name: 'New task title' })
  await title.fill('Mark the bend')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page
    .getByRole('button', { name: 'Complete Mark the bend', exact: true })
    .click()
  await page.getByRole('link', { name: 'Garden', exact: true }).click()
  const garden = page.getByRole('region', { name: 'Garden' })
  await expect(garden).toHaveAttribute('data-territory-radius', '44')
  await page.getByLabel('Forest region').selectOption('willow-bend')
  await expect(page.locator('.forest-place')).toHaveText('Grove 4')
  await expect(page.locator('.forest-caption')).toContainText('Sparrows')
  await page.getByRole('button', { name: 'Previous state' }).click()
  await expect(page.getByText('Recorded state', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Previous state' }).click()
  await expect(page.getByText('Starting state', { exact: true })).toBeVisible()
  await expect(garden).toHaveAttribute('data-territory-radius', '23')
  await expect(
    page.getByLabel('Forest region').locator('option[value=willow-bend]'),
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Trailhead', exact: true }).click()
  await expect(
    page.getByRole('img', { name: 'Trailhead clearing' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Return to live' }).click()
  await expect(garden).toHaveAttribute('data-territory-radius', '44')
})
