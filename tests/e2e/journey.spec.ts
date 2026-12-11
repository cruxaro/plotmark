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
