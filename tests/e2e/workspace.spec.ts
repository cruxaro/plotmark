import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const view = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
const complete = (page: Page, title: string) =>
  page.getByRole('button', { name: `Complete ${title}`, exact: true })
const actions = (page: Page, title: string) =>
  page.getByRole('button', { name: `Actions for ${title}`, exact: true })
const draftTitle = (page: Page) =>
  page.getByRole('textbox', { name: 'New task title' })
const growth = (page: Page) =>
  page.getByRole('meter', { name: 'Growth in this bed' })

const section = (page: Page, name: 'Tasks' | 'Garden' | 'Progress') =>
  page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name })

async function showGarden(page: Page, count: number) {
  await section(page, 'Garden').click()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', String(count))
}

async function checkGrowth(page: Page, count: number) {
  await showGarden(page, count)
  await section(page, 'Tasks').click()
}

async function openWorkspace(page: Page) {
  await page.goto('/')
  await expect(view(page, 'Add')).toBeEnabled()
}

async function add(page: Page, title: string, dueDate?: string) {
  await draftTitle(page).fill(title)
  if (dueDate) await page.getByLabel('Due date (optional)').fill(dueDate)
  await draftTitle(page).press('Enter')
  await expect(complete(page, title)).toBeVisible()
}

async function confirmDelete(page: Page, title: string) {
  await actions(page, title).click()
  await page.getByRole('menuitem', { name: 'Delete task' }).click()
  const dialog = page.getByRole('dialog', { name: 'Delete task?' })
  await expect(
    dialog.getByText('Deleting a completed task keeps the growth it earned.'),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(dialog).not.toBeVisible()
}

test('add, edit, complete, undo, reopen, and delete with persistence', async ({
  page,
  baseURL,
}) => {
  const appOrigin = new URL(baseURL!).origin
  const consoleErrors: string[] = []
  const externalRequests: string[] = []
  page.on('pageerror', (error) => consoleErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== appOrigin)
      externalRequests.push(request.url())
  })
  await openWorkspace(page)
  await expect(view(page, 'Open')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Optional', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Due date (optional)')).toHaveValue('')
  const bed = page.getByRole('img', { name: 'Garden bed 1' })
  await expect(bed).toHaveCount(0)
  await showGarden(page, 0)
  await expect(bed).toHaveAccessibleDescription(
    'Bare soil with six planting spots',
  )
  await section(page, 'Tasks').click()
  await add(page, 'Read the field notes', '2026-05-28')

  const original = 'Read the field notes'
  const title = 'File the field notes'
  await actions(page, original).click()
  await page.getByRole('menuitem', { name: 'Edit task' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit task' })
  await expect(edit.getByLabel('Title', { exact: true })).toHaveValue(original)
  await expect(edit.getByLabel('Due date (optional)')).toHaveValue('2026-05-28')
  await edit.getByLabel('Title', { exact: true }).fill(title)
  await edit.getByLabel('Due date (optional)').fill('2026-06-05')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(actions(page, title)).toBeFocused()
  await expect(page.locator('time[datetime="2026-06-05"]')).toBeVisible()

  const completion = complete(page, title)
  await completion.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText(
    'Task completed. A sprout appeared.',
  )
  await showGarden(page, 1)
  await expect(bed).toHaveAccessibleDescription('Basil, sprout')
  await section(page, 'Tasks').click()
  await expect(view(page, 'Undo')).not.toBeFocused()
  await view(page, 'Undo').click()
  await expect(completion).toBeVisible()
  await checkGrowth(page, 0)

  await completion.click()
  await checkGrowth(page, 1)
  await page.reload()
  await checkGrowth(page, 1)
  await view(page, 'Completed').click()
  await page.getByRole('button', { name: `Reopen ${title}` }).click()
  await checkGrowth(page, 0)
  await view(page, 'Open').click()
  await expect(completion).toBeVisible()
  await completion.click()
  await view(page, 'Completed').click()
  await confirmDelete(page, title)
  await expect(
    page.getByRole('heading', { name: 'No completed tasks' }),
  ).toBeVisible()
  await checkGrowth(page, 1)
  await add(page, 'Open task to delete')
  await confirmDelete(page, 'Open task to delete')
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'No open tasks' }),
  ).toBeVisible()
  await checkGrowth(page, 1)
  await view(page, 'Completed').click()
  await expect(
    page.getByRole('heading', { name: 'No completed tasks' }),
  ).toBeVisible()
  expect(consoleErrors).toEqual([])
  expect(externalRequests).toEqual([])
})

test('matures plants, prevents repeat submissions, rolls over, and browses beds', async ({
  page,
}) => {
  test.setTimeout(60000)
  await useStillGarden(page)
  await openWorkspace(page)
  await draftTitle(page).fill('   ')
  await draftTitle(page).press('Enter')
  await expect(page.getByRole('alert')).toHaveText('Enter a task title.')
  const first = 'Plant 01'
  await draftTitle(page).fill(first)
  await page.getByRole('form', { name: 'Add a task' }).evaluate((form) => {
    const composer = form as HTMLFormElement
    composer.requestSubmit()
    composer.requestSubmit()
  })
  await expect(complete(page, first)).toHaveCount(1)
  await complete(page, first).evaluate((button) => {
    const toggle = button as HTMLButtonElement
    toggle.click()
    toggle.click()
  })
  await checkGrowth(page, 1)
  for (let index = 2; index <= 19; index++) {
    const title = `Plant ${String(index).padStart(2, '0')}`
    await add(page, title)
    await complete(page, title).click()
    await expect(page.getByRole('status')).toContainText('Task completed.')
    if (index === 2 || index === 3) {
      await showGarden(page, index)
      await expect(
        page.getByRole('img', { name: 'Garden bed 1' }),
      ).toHaveAccessibleDescription(
        index === 2 ? 'Basil, young' : 'Basil, mature',
      )
      await section(page, 'Tasks').click()
    }
  }
  await section(page, 'Garden').click()
  await view(page, 'Browse beds').click()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '1')
  await expect(
    page.getByRole('img', { name: 'Garden bed 2' }),
  ).toHaveAccessibleDescription('Calendula, sprout')
  await expect(page.getByText('19 contributions')).toBeVisible()
  await view(page, 'Previous bed').click()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '18')
  await expect(
    page.getByRole('img', { name: 'Garden bed 1' }),
  ).toHaveAccessibleDescription(
    'Basil, mature; Calendula, mature; Oats, mature; Nasturtium, mature; Fern, mature; Chamomile, mature',
  )
  await view(page, 'Next bed').click()
  await expect(page.getByRole('img', { name: 'Garden bed 2' })).toBeVisible()
  await view(page, 'Water new growth').click()
  await expect(
    page.getByText('Watered 19 growth steps across 2 beds.'),
  ).toBeVisible()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '1')
})

async function clickInBothTabs(tabs: [Page, Page], buttonName: string) {
  const [first] = tabs
  // Hold a write transaction so both clicks reach the app before either write commits.
  await first.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('plotmark')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const connection = open.result
          const transaction = connection.transaction(
            ['tasks', 'growth'],
            'readwrite',
          )
          const tasks = transaction.objectStore('tasks')
          let released = false
          window.addEventListener(
            'release-test-transaction',
            () => {
              released = true
            },
            { once: true },
          )
          transaction.oncomplete = () => connection.close()
          transaction.onabort = () => reject(transaction.error)

          function keepOpen() {
            tasks.get('').onsuccess = () => {
              if (!released) keepOpen()
              resolve()
            }
          }
          keepOpen()
        }
      }),
  )
  try {
    await Promise.all(
      tabs.map((tab) =>
        view(tab, buttonName).evaluate((button) =>
          (button as HTMLButtonElement).click(),
        ),
      ),
    )
  } finally {
    await first.evaluate(() =>
      window.dispatchEvent(new Event('release-test-transaction')),
    )
  }
}

test('keeps two tabs consistent while both complete and reopen the same task', async ({
  page,
  context,
}) => {
  await openWorkspace(page)
  await add(page, 'Shared task')
  const other = await context.newPage()
  await openWorkspace(other)
  await clickInBothTabs([page, other], 'Complete Shared task')
  for (const tab of [page, other]) {
    await checkGrowth(tab, 1)
    await view(tab, 'Completed').click()
  }
  await clickInBothTabs([page, other], 'Reopen Shared task')
  for (const tab of [page, other]) {
    await checkGrowth(tab, 0)
    await view(tab, 'Open').click()
    await expect(complete(tab, 'Shared task')).toBeVisible()
  }
  await showGarden(page, 0)
  await complete(other, 'Shared task').click()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '1')
  await view(page, 'Previous state').click()
  await expect(page.getByText('Recorded state')).toBeVisible()
  await view(page, 'Previous state').click()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '0')
  await view(page, 'Return to live').click()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '1')
  await page.reload()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '1')
})

test('updates Today at local midnight and when the tab regains focus', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2027-01-02T05:59:00Z') })
  await openWorkspace(page)
  await add(page, 'Undated')
  await add(page, 'Overdue note', '2026-12-31')
  await add(page, 'Last task of the day', '2027-01-01')
  await add(page, 'After midnight', '2027-01-02')
  await add(page, 'After returning to the tab', '2027-01-03')
  await view(page, 'Today').click()
  await expect(page.locator('.task-title')).toHaveText([
    'Overdue note',
    'Last task of the day',
  ])
  await page.clock.fastForward(60_001)
  await expect(page.locator('.task-title')).toHaveText([
    'Overdue note',
    'Last task of the day',
    'After midnight',
  ])
  await expect(
    page.locator('time[datetime="2027-01-02"]').filter({ hasText: 'Today' }),
  ).toBeVisible()
  await page.clock.setSystemTime(new Date('2027-01-03T17:00:00Z'))
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(complete(page, 'After returning to the tab')).toBeVisible()
  await expect(complete(page, 'Undated')).toHaveCount(0)
  await view(page, 'Open').click()
  await expect(complete(page, 'Undated')).toBeVisible()
})

async function abortNextStoreWrite(
  page: Page,
  storeName: string,
  method: 'add' | 'put' = 'add',
) {
  await page.evaluate(
    ({ storeName, method }) => {
      const original = IDBObjectStore.prototype[method]
      IDBObjectStore.prototype[method] = function (
        value: unknown,
        key?: IDBValidKey,
      ) {
        const request = original.call(this, value, key)
        if (this.name === storeName) {
          IDBObjectStore.prototype[method] = original
          this.transaction.abort()
        }
        return request
      }
    },
    { storeName, method },
  )
}

test('recovers from failed writes with the draft and committed data intact', async ({
  page,
}) => {
  await openWorkspace(page)
  await abortNextStoreWrite(page, 'tasks')
  const title = 'Water before sunrise'
  await draftTitle(page).fill(title)
  await page.getByLabel('Due date (optional)').fill('2027-03-18')
  await view(page, 'Add').click()
  await expect(page.getByRole('alert')).toContainText('Try Add again.')
  await expect(draftTitle(page)).toHaveValue(title)
  await expect(page.getByLabel('Due date (optional)')).toHaveValue('2027-03-18')
  await expect(
    page.getByRole('heading', { name: 'No open tasks' }),
  ).toBeVisible()
  await view(page, 'Add').click()
  await expect(complete(page, title)).toBeVisible()

  await abortNextStoreWrite(page, 'history')
  await complete(page, title).click()
  await expect(page.getByRole('alert')).toContainText(
    'Try its completion button again.',
  )
  await checkGrowth(page, 0)
  await expect(complete(page, title)).toBeVisible()
  await view(page, 'Completed').click()
  await expect(
    page.getByRole('heading', { name: 'No completed tasks' }),
  ).toBeVisible()
  await view(page, 'Open').click()
  await complete(page, title).click()
  await checkGrowth(page, 1)
  await page.reload()
  await checkGrowth(page, 1)
})

test('retries a storage opening error without clearing typed input', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (name: string, version?: number) {
      if (name === 'plotmark') {
        IDBFactory.prototype.open = original
        throw new DOMException(
          'Storage temporarily unavailable',
          'SecurityError',
        )
      }
      return original.call(this, name, version)
    }
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText(
    'Check whether this browser allows site storage',
  )
  await expect(view(page, 'Add')).toBeDisabled()
  await draftTitle(page).fill('Keep this draft')
  await view(page, 'Try again').click()
  await expect(view(page, 'Add')).toBeEnabled()
  await expect(draftTitle(page)).toHaveValue('Keep this draft')
  await draftTitle(page).press('Enter')
  await expect(complete(page, 'Keep this draft')).toBeVisible()
})

test('keeps focus and long titles accessible with reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openWorkspace(page)
  const axe = () =>
    new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
  expect((await axe()).violations).toEqual([])
  const title = 'LongUnbrokenTitle'.repeat(13)
  await add(page, title, '2026-11-05')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth))
  const menu = actions(page, title)
  await menu.focus()
  await expect(menu).toBeFocused()
  await page.keyboard.press('Enter')
  const edit = page.getByRole('menuitem', { name: 'Edit task' })
  const remove = page.getByRole('menuitem', { name: 'Delete task' })
  await expect(edit).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(
    page.getByRole('menuitem', { name: 'Pin to Up next' }),
  ).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(remove).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(edit).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(menu).not.toBeFocused()
  await menu.press('ArrowUp')
  await expect(remove).toBeFocused()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Delete task?' })
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(
    dialog.getByRole('button', { name: 'Delete', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()

  await complete(page, title).click()
  await checkGrowth(page, 1)
  await expect(view(page, 'Undo')).toHaveCSS('transition-duration', '0s')
  await view(page, 'Completed').click()
  await expect(page.getByText(title)).toBeVisible()
  expect((await axe()).violations).toEqual([])

  await showGarden(page, 1)
  await expect(
    page.getByRole('heading', { name: 'Garden', exact: true }),
  ).toBeFocused()
  await expect(draftTitle(page)).toBeHidden()
  expect((await axe()).violations).toEqual([])
})

test('opens the separate 3D garden on demand and returns to the task draft', async ({
  page,
  browser,
  browserName,
  isMobile,
}) => {
  if (test.info().project.name === 'webkit-phone') {
    expect(browser.browserType().name()).toBe('webkit')
  }
  const rendererRequests: string[] = []
  page.on('request', (request) => {
    if (/\/garden-renderer-[^/]+\.js$/.test(request.url()))
      rendererRequests.push(request.url())
  })

  await openWorkspace(page)
  await draftTitle(page).fill('Keep this draft')
  expect(rendererRequests).toEqual([])
  await showGarden(page, 0)
  await expect.poll(() => rendererRequests.length).toBe(1)
  await expect(draftTitle(page)).toBeHidden()

  // Chromium CI exercises the renderer itself. WebKit runners can lack WebGL 2.
  if (browserName === 'chromium') {
    const canvas = page.locator('.garden-canvas canvas')
    const rotate = view(page, 'Rotate right')
    await expect(rotate).toBeVisible()
    const { x, y, width, height } = (await canvas.boundingBox())!
    const center = { x: x + width / 2, y: y + height / 2 }
    const scene = () =>
      page.screenshot({
        clip: { x: center.x - 65, y: center.y - 32, width: 130, height: 64 },
      })
    const initial = await scene()
    await rotate.press('Enter')
    const turned = await scene()
    expect(turned.equals(initial)).toBe(false)
    await view(page, 'Reset view').click()
    expect((await scene()).equals(initial)).toBe(true)
    await view(page, 'Zoom in').click()
    expect((await scene()).equals(initial)).toBe(false)
    await view(page, 'Reset view').click()
    if (isMobile) {
      const cdp = await page.context().newCDPSession(page)
      const fingers = (distance: number) => [
        { x: center.x - distance, y: center.y, id: 0 },
        { x: center.x + distance, y: center.y, id: 1 },
      ]
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: fingers(26),
      })
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: fingers(55),
      })
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: fingers(76),
      })
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
      await cdp.detach()
    } else {
      await page.mouse.move(center.x, center.y)
      await page.mouse.down()
      await page.mouse.move(center.x + 75, center.y + 20, { steps: 5 })
      await page.mouse.up()
    }
    expect((await scene()).equals(initial)).toBe(false)
  }

  await page.goBack()
  await expect(draftTitle(page)).toHaveValue('Keep this draft')
  await expect(page.locator('.garden-canvas canvas')).toHaveCount(0)
  await page.goForward()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '0')
})

async function useStillGarden(page: Page) {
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

test('shows saved plant stages when interactive 3D is unavailable', async ({
  page,
}) => {
  await useStillGarden(page)
  await openWorkspace(page)
  await add(page, 'Keep the garden readable')
  await complete(page, 'Keep the garden readable').click()
  await showGarden(page, 1)
  await expect(page.getByText('Still view.', { exact: false })).toBeVisible()
  await expect(
    page.getByRole('img', { name: 'Garden bed 1' }),
  ).toHaveAccessibleDescription('Basil, sprout')
  await expect(page.getByRole('group', { name: 'Garden camera' })).toHaveCount(
    0,
  )
})

test('upgrades a production garden and navigates dated history after a quiet week', async ({
  page,
}) => {
  await page.goto('/IBM-Plex-Sans-OFL.txt')
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        // Dexie v1 maps to native IndexedDB version 10.
        const open = indexedDB.open('plotmark', 10)
        open.onerror = () => reject(open.error)
        open.onupgradeneeded = () => {
          const tasks = open.result.createObjectStore('tasks', {
            keyPath: 'id',
          })
          const growth = open.result.createObjectStore('growth', {
            keyPath: 'taskId',
          })
          tasks.add({
            id: 'old-open',
            title: 'Keep this dated task',
            dueDate: '2026-12-22',
            createdAt: 1,
            completion: null,
          })
          tasks.add({
            id: 'old-done',
            title: 'Already finished',
            dueDate: null,
            createdAt: 2,
            completion: { at: 3, token: 'v1-token' },
          })
          growth.add({ taskId: 'old-done' })
          growth.add({ taskId: 'previously-deleted' })
        }
        open.onsuccess = () => {
          open.result.close()
          resolve()
        }
      }),
  )
  const migration = '2026-12-10T19:00:00.000Z'
  const followingWeek = '2026-12-17T19:00:00.000Z'
  await page.clock.setFixedTime(new Date(migration))
  await openWorkspace(page)
  await expect(complete(page, 'Keep this dated task')).toBeVisible()
  await expect(page.locator('li time[datetime="2026-12-22"]')).toBeVisible()
  await view(page, 'Completed').click()
  await expect(view(page, 'Reopen Already finished')).toBeVisible()
  await showGarden(page, 2)
  await expect(view(page, 'Water new growth')).toBeDisabled()
  await page.clock.setFixedTime(new Date(followingWeek))
  await page.reload()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '2')
  await view(page, 'Previous state').click()
  const period = page.getByRole('group', { name: 'Garden history' })
  await expect(period.getByText('Starting state')).toBeVisible()
  await expect(period.locator('time')).toHaveAttribute('datetime', migration)
  await expect(view(page, 'Previous state')).toBeDisabled()
  await view(page, 'Return to live').click()
  await expect(period.getByText('Live plot')).toBeVisible()
  await section(page, 'Tasks').click()
  await complete(page, 'Keep this dated task').click()
  await showGarden(page, 3)
  await view(page, 'Previous state').click()
  await expect(period.locator('time')).toHaveAttribute(
    'datetime',
    followingWeek,
  )
  await view(page, 'Previous state').click()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '2')
  await view(page, 'Next state').click()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '3')
  await view(page, 'Return to live').click()
  await expect(period.getByText('Live plot')).toBeVisible()
})

test('waters once across tabs and recovers a failed watering in the reduced-motion still view', async ({
  page,
  context,
}) => {
  await useStillGarden(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openWorkspace(page)
  for (const title of ['Fill the watering can', 'Sort the seed packets']) {
    await add(page, title)
    await complete(page, title).click()
    await expect(page.getByRole('status')).toContainText('Task completed.')
  }
  await showGarden(page, 2)
  const other = await context.newPage()
  await other.goto('/#/garden')
  await expect(growth(other)).toHaveAttribute('aria-valuenow', '2')
  const water = view(page, 'Water new growth')
  await expect(view(other, 'Water new growth')).toBeEnabled()

  await abortNextStoreWrite(page, 'presentation', 'put')
  await water.click()
  await expect(page.getByRole('alert')).toHaveText(
    'Couldn’t water the garden. Try again.',
  )
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '2')
  await expect(view(other, 'Water new growth')).toBeEnabled()
  await water.focus()
  await water.evaluate((element) => {
    const button = element as HTMLButtonElement
    button.click()
    button.click()
  })
  await expect(page.getByText('Watered 2 growth steps.')).toBeVisible()
  await expect(water).toBeDisabled()
  await expect(water).toBeFocused()
  await expect(view(other, 'Water new growth')).toBeDisabled()
  await expect(page.locator('.still-watering')).toHaveCSS(
    'animation-name',
    'none',
  )
  await page.reload()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '2')
  await expect(water).toBeDisabled()
})

test('pins tasks once, stays in sync and restores a pin on undo', async ({
  page,
  context,
}) => {
  await openWorkspace(page)
  const pinned = page.getByRole('region', { name: 'Up next' })
  await expect(pinned).toHaveCount(0)
  for (const title of [
    'Order seed packets',
    'Mend the garden gate',
    'Label the pots',
    'Check the water barrel',
  ]) {
    await add(page, title)
  }
  async function pin(title: string) {
    await actions(page, title).click()
    await page.getByRole('menuitem', { name: 'Pin to Up next' }).click()
  }
  const other = await context.newPage()
  await openWorkspace(other)
  for (const title of [
    'Order seed packets',
    'Mend the garden gate',
    'Label the pots',
  ]) {
    await pin(title)
    await expect(pinned.getByText(title)).toBeVisible()
    await expect(actions(page, title)).toBeFocused()
  }
  await expect(
    other.getByRole('region', { name: 'Up next' }).getByRole('listitem'),
  ).toHaveCount(3)
  await expect(
    page.getByText('Order seed packets', { exact: true }),
  ).toHaveCount(1)
  await pin('Check the water barrel')
  await expect(
    page.getByText('Up next is full. Unpin one of its three tasks first.'),
  ).toBeVisible()
  await expect(pinned.getByRole('listitem')).toHaveCount(3)

  await complete(page, 'Order seed packets').click()
  await expect(pinned.getByRole('listitem')).toHaveCount(2)
  await view(page, 'Undo').click()
  await expect(pinned.getByText('Order seed packets')).toBeVisible()
  await page.reload()
  await expect(pinned.getByRole('listitem')).toHaveCount(3)
  await actions(page, 'Order seed packets').click()
  await page.getByRole('menuitem', { name: 'Unpin from Up next' }).click()
  await expect(pinned.getByRole('listitem')).toHaveCount(2)
  await expect(actions(page, 'Order seed packets')).toBeFocused()
  await expect(
    other.getByRole('region', { name: 'Up next' }).getByRole('listitem'),
  ).toHaveCount(2)
  await confirmDelete(page, 'Mend the garden gate')
  await expect(pinned.getByRole('listitem')).toHaveCount(1)
})

test('searches open and completed titles and focuses the selected task', async ({
  page,
}) => {
  await openWorkspace(page)
  await add(page, 'Review the greenhouse list')
  await add(page, 'Wash the greenhouse windows')
  await complete(page, 'Wash the greenhouse windows').click()
  await expect(complete(page, 'Wash the greenhouse windows')).toHaveCount(0)
  const shortcutButton = view(page, 'Search tasks')
  const search = page.getByRole('combobox', { name: 'Search task titles' })
  await shortcutButton.click()
  await expect(search).toBeFocused()
  await search.fill('nothing matches this')
  await expect(page.getByText('No matching tasks.')).toBeVisible()
  await search.press('Escape')
  await expect(shortcutButton).toBeFocused()

  await section(page, 'Garden').click()
  await page.keyboard.press('Control+k')
  await expect(search).toBeFocused()
  await search.fill('GREENHOUSE')
  const result = page.getByRole('option', {
    name: /Wash the greenhouse windows.*Completed/,
  })
  await expect(result).toBeVisible()
  await search.press('ArrowDown')
  await expect(result).toHaveAttribute('aria-selected', 'true')
  await search.press('Enter')
  await expect(section(page, 'Tasks')).toHaveAttribute('aria-current', 'page')
  await expect(view(page, 'Completed')).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: 'Wash the greenhouse windows' }),
  ).toBeFocused()

  await page.keyboard.press('Meta+k')
  await search.fill('review')
  await page
    .getByRole('option', { name: /Review the greenhouse list.*Open/ })
    .click()
  await expect(view(page, 'Open')).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: 'Review the greenhouse list' }),
  ).toBeFocused()
})

test('plots zero, missing days and decreases, and opens the selected history date', async ({
  page,
  isMobile,
  context,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-08T18:00:00Z'))
  await openWorkspace(page)
  await section(page, 'Progress').click()
  const days = page.getByRole('group', { name: 'Explore daily growth' })
  const detail = page.locator('.chart-detail')
  await expect(days.getByRole('button')).toHaveCount(7)
  await expect(detail.getByText('0 growth steps')).toBeVisible()
  const earlier = days.getByRole('button', {
    name: /Dec 7, 2026, before recording began/,
  })
  if (isMobile) await earlier.tap()
  else await earlier.hover()
  await expect(detail.getByText('Before recording began')).toBeVisible()
  await expect(
    detail.getByRole('link', { name: 'View in Garden' }),
  ).toHaveCount(0)
  await view(page, '30 days').click()
  await expect(days.getByRole('button')).toHaveCount(30)
  await expect(detail.getByText('0 growth steps')).toBeVisible()
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
    ).violations,
  ).toEqual([])

  await section(page, 'Tasks').click()
  for (const title of ['Plant the sage', 'Clear the footpath']) {
    await add(page, title)
    await complete(page, title).click()
    await expect(complete(page, title)).toHaveCount(0)
  }
  await page.clock.setFixedTime(new Date('2026-12-09T18:00:00Z'))
  await view(page, 'Completed').click()
  await view(page, 'Reopen Plant the sage').click()
  await expect(view(page, 'Reopen Plant the sage')).toHaveCount(0)

  await page.clock.setFixedTime(new Date('2026-12-10T18:00:00Z'))
  await page.reload()
  await section(page, 'Progress').click()
  await expect(
    days.getByRole('button', { name: /Dec 10, 2026, 1 growth step/ }),
  ).toHaveAttribute('aria-pressed', 'true')
  const top = days.getByRole('button', { name: /Dec 8, 2026, 2 growth steps/ })
  await top.focus()
  await expect(detail.getByText('2 growth steps')).toBeVisible()
  await top.press('ArrowRight')
  await expect(
    days.getByRole('button', { name: /Dec 9, 2026, 1 growth step/ }),
  ).toBeFocused()
  await expect(detail.getByText('1 growth step')).toBeVisible()
  await top.focus()
  await detail.getByRole('link', { name: 'View in Garden' }).click()
  await expect(page).toHaveURL(/#\/garden\?state=\d+&date=2026-12-08/)
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '2')
  const history = page.getByRole('group', { name: 'Garden history' })
  await expect(history.locator('time')).toHaveAttribute(
    'datetime',
    '2026-12-08',
  )
  await view(page, 'Return to live').click()
  await expect(page).toHaveURL(/#\/garden$/)
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '1')
  await expect(history.getByText('Live plot')).toBeVisible()

  const quietDay = new Date('2026-12-14T18:00:00Z')
  await page.clock.setFixedTime(quietDay)
  await page.reload()
  await section(page, 'Progress').click()
  await expect(days.getByRole('button')).toHaveCount(7)
  await expect(
    days.getByRole('button', { name: /before recording began/ }),
  ).toHaveCount(0)
  await expect(detail.getByText('1 growth step')).toBeVisible()
  const other = await context.newPage()
  await other.clock.setFixedTime(quietDay)
  await openWorkspace(other)
  await view(other, 'Completed').click()
  await view(other, 'Reopen Clear the footpath').click()
  await expect(detail.getByText('0 growth steps')).toBeVisible()
})

const groveGrowth = (page: Page) =>
  page.getByRole('meter', { name: 'Trees in this grove' })

async function legacyContributions(page: Page, count: number) {
  await page.goto('/IBM-Plex-Sans-OFL.txt')
  await page.evaluate(
    (total) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('plotmark', 10)
        open.onerror = () => reject(open.error)
        open.onupgradeneeded = () => {
          open.result.createObjectStore('tasks', { keyPath: 'id' })
          const ledger = open.result.createObjectStore('growth', {
            keyPath: 'taskId',
          })
          for (let i = 0; i < total; i++) ledger.add({ taskId: 'removed-' + i })
        }
        open.onsuccess = () => {
          open.result.close()
          resolve()
        }
      }),
    count,
  )
}

test('grows from the old bed to the first tree, follows other tabs, and restores dated forest states', async ({
  page,
  context,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-06T18:00:00Z'))
  await legacyContributions(page, 17)
  await openWorkspace(page)
  const observer = await context.newPage()
  await useStillGarden(observer)
  await observer.goto('/#/garden')
  await expect(growth(observer)).toHaveAttribute('aria-valuenow', '17')
  const valley = observer.getByRole('img', { name: 'River valley, Grove 1' })

  await page.clock.setFixedTime(new Date('2026-12-07T18:00:00Z'))
  await add(page, 'Clear the trailhead')
  await complete(page, 'Clear the trailhead').click()
  await expect(valley).toHaveAccessibleDescription(/0 trees.*Swallow/)
  await view(page, 'Undo').click()
  await expect(growth(observer)).toHaveAttribute('aria-valuenow', '17')
  await complete(page, 'Clear the trailhead').click()
  await expect(groveGrowth(observer)).toHaveAttribute('aria-valuenow', '0')
  await view(observer, 'Trailhead').click()
  await expect(
    observer.getByRole('img', { name: 'Trailhead clearing' }),
  ).toBeVisible()
  await view(observer, 'Overview').click()

  await page.clock.setFixedTime(new Date('2026-12-08T18:00:00Z'))
  await add(page, 'Check the river bend')
  await complete(page, 'Check the river bend').click()
  await expect(valley).toHaveAccessibleDescription(/1 tree.*Swallow/)
  await view(page, 'Completed').click()
  await view(page, 'Reopen Check the river bend').click()
  await expect(valley).toHaveAccessibleDescription(/0 trees/)
  await view(page, 'Open').click()
  await complete(page, 'Check the river bend').click()
  await view(page, 'Completed').click()
  await confirmDelete(page, 'Check the river bend')
  await observer.reload()
  await expect(valley).toHaveAccessibleDescription(/1 tree/)

  await observer.clock.setFixedTime(new Date('2026-12-10T18:00:00Z'))
  await observer.reload()
  await section(observer, 'Progress').click()
  const chart = observer.getByRole('group', { name: 'Explore daily growth' })
  const historicalDate = (date: number, count: number) =>
    chart.getByRole('button', {
      name: new RegExp(`Dec ${date}, 2026, ${count} growth steps`),
    })
  for (const [date, count] of [
    [6, 17],
    [7, 18],
    [9, 19],
  ]) {
    await historicalDate(date, count).focus()
    await observer.getByRole('link', { name: 'View in Garden' }).click()
    if (count === 17)
      await expect(growth(observer)).toHaveAttribute('aria-valuenow', '17')
    else
      await expect(groveGrowth(observer)).toHaveAttribute(
        'aria-valuenow',
        String(count - 18),
      )
    await expect(
      observer.getByRole('group', { name: 'Garden history' }).locator('time'),
    ).toHaveAttribute('datetime', `2026-12-0${date}`)
    await view(observer, 'Return to live').click()
    await expect(valley).toHaveAccessibleDescription(/1 tree/)
    await section(observer, 'Progress').click()
  }
})

test('recalculates wildlife and new groves, keeps watering optional, and navigates the still view by keyboard', async ({
  page,
}) => {
  await useStillGarden(page)
  await page.clock.setFixedTime(new Date('2026-12-08T18:00:00Z'))
  await legacyContributions(page, 23)
  await page.goto('/#/garden')
  const valley = page.getByRole('img', { name: 'River valley, Grove 1' })
  await expect(valley).toHaveAccessibleDescription(/5 trees.*Swallow/)
  await expect(valley).not.toHaveAccessibleDescription(/Butterflies/)

  await section(page, 'Tasks').click()
  await page.clock.setFixedTime(new Date('2026-12-09T18:00:00Z'))
  await add(page, 'Look for butterflies')
  await complete(page, 'Look for butterflies').click()
  await section(page, 'Garden').click()
  await expect(valley).toHaveAccessibleDescription(/6 trees.*Butterflies/)
  await expect(
    page
      .getByRole('region', { name: 'Garden' })
      .getByText(/Butterflies arrived/),
  ).toBeVisible()
  await page.locator('.forest-guide summary').press('Enter')
  await view(page, 'Visit Butterflies, Grove 1').press('Enter')
  await expect(page.locator('.forest-place')).toBeFocused()
  await expect(page.locator('.forest-place')).toHaveText('Butterflies')
  await view(page, 'Water new growth').click()
  await expect(view(page, 'Water new growth')).toBeDisabled()
  await expect(valley).toHaveAccessibleDescription(/6 trees.*Butterflies/)
  await section(page, 'Tasks').click()
  await view(page, 'Completed').click()
  await view(page, 'Reopen Look for butterflies').click()
  await section(page, 'Garden').click()
  await expect(valley).toHaveAccessibleDescription(/5 trees.*Swallow/)
  await expect(valley).not.toHaveAccessibleDescription(/Butterflies/)

  await section(page, 'Tasks').click()
  await view(page, 'Open').click()
  await complete(page, 'Look for butterflies').click()
  await page.clock.setFixedTime(new Date('2026-12-10T18:00:00Z'))
  for (let count = 25; count <= 43; count++) {
    const title = 'River walk ' + count
    await add(page, title)
    await complete(page, title).click()
    await expect(complete(page, title)).toHaveCount(0)
  }
  await section(page, 'Garden').click()
  const next = view(page, 'Next grove')
  if (await next.isEnabled()) await next.click()
  const upper = page.getByRole('img', { name: 'River valley, Grove 2' })
  await expect(upper).toHaveAccessibleDescription(/1 tree/)
  await view(page, 'Previous grove').click()
  await expect(valley).toHaveAccessibleDescription(
    /24 trees.*Rabbit, Heron, Deer/,
  )
  await view(page, 'Next grove').click()
  await section(page, 'Tasks').click()
  await view(page, 'Completed').click()
  await page.clock.setFixedTime(new Date('2026-12-11T18:00:00Z'))
  await view(page, 'Reopen River walk 43').click()
  await view(page, 'Reopen River walk 42').click()
  await section(page, 'Garden').click()
  await expect(valley).toHaveAccessibleDescription(/23 trees.*Heron/)
  await expect(valley).not.toHaveAccessibleDescription(/Deer/)
  await expect(next).toHaveCount(0)
  await page.reload()
  await section(page, 'Progress').click()
  await page
    .getByRole('button', { name: /Dec 10, 2026, 43 growth steps/ })
    .focus()
  await page.getByRole('link', { name: 'View in Garden' }).click()
  await expect(upper).toHaveAccessibleDescription(/1 tree/)
  await view(page, 'Previous grove').click()
  await expect(valley).toHaveAccessibleDescription(/24 trees.*Deer/)
  await view(page, 'Return to live').click()
  await expect(valley).toHaveAccessibleDescription(/23 trees.*Heron/)
})

test('keeps a large saved forest navigable at 320 px and respects reduced motion', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 320, height: 760 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await legacyContributions(page, 2425)
  await page.goto('/#/garden')
  const valley = page.getByRole('img', { name: 'River valley, Grove 1' })
  await expect(valley).toHaveAccessibleDescription(/24 trees.*Deer/)
  await expect(page.getByRole('button', { name: 'Pause motion' })).toHaveCount(
    0,
  )
  const canvas = page.locator('.garden-canvas canvas')
  if (browserName === 'chromium') {
    const rotate = view(page, 'Rotate right')
    await expect(rotate).toBeVisible()
    const initial = await canvas.screenshot()
    await rotate.press('Enter')
    const turned = await canvas.screenshot()
    expect(turned.equals(initial)).toBe(false)
    await view(page, 'Reset view').press('Enter')
    expect((await canvas.screenshot()).equals(turned)).toBe(false)
    await expect(page.locator('.workspace-garden .bed-stage')).toHaveAttribute(
      'data-scale',
      'Garden',
    )
  }
  await page.getByText('Jump to a grove', { exact: true }).click()
  await page.getByLabel('Grove number').fill('101')
  await view(page, 'Go').click()
  await expect(
    page.getByRole('img', { name: 'River valley, Grove 101' }),
  ).toHaveAccessibleDescription(/7 trees/)
  await view(page, 'Trailhead').click()
  await expect(
    page.getByRole('img', { name: 'Trailhead clearing' }),
  ).toBeVisible()
  await view(page, 'Browse beds').click()
  await expect(growth(page)).toBeVisible()
  await view(page, 'Previous bed').click()
  await expect(growth(page)).toHaveAttribute('aria-valuenow', '18')
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await section(page, 'Tasks').click()
  await expect(canvas).toHaveCount(0)
})

type TrackedWindow = typeof window & {
  gardenFrames: () => number
  setGardenHidden: (hidden: boolean) => void
}

test('opens the close garden and remembers paused wildlife motion', async ({
  page,
  browserName,
}) => {
  test.setTimeout(60000)
  await page.addInitScript(() => {
    let frames = 0
    let hidden = false
    Object.defineProperty(document, 'hidden', { get: () => hidden })
    Object.assign(window, {
      gardenFrames: () => frames,
      setGardenHidden(value: boolean) {
        hidden = value
        document.dispatchEvent(new Event('visibilitychange'))
      },
    })
    const clear = WebGL2RenderingContext.prototype.clear
    WebGL2RenderingContext.prototype.clear = function (mask) {
      if (
        this.canvas instanceof HTMLCanvasElement &&
        this.canvas.closest('.workspace-garden .garden-canvas')
      )
        frames++
      clear.call(this, mask)
    }
  })
  await legacyContributions(page, 42)
  await page.clock.install()
  await page.goto('/#/garden')
  const canvas = page.locator('.garden-canvas canvas')
  await expect(
    page.getByRole('img', { name: 'River valley, Grove 1' }),
  ).toBeVisible()
  const pause = view(page, 'Pause motion')
  await expect(pause.or(page.locator('.garden-fallback'))).toBeVisible({
    timeout: 20000,
  })
  if (await page.locator('.garden-fallback').isVisible()) {
    expect(browserName).toMatch(/^(webkit|firefox)$/)
    await expect(
      page.getByText(
        'Still view. Interactive 3D is unavailable in this browser.',
      ),
    ).toBeVisible()
    return
  }

  await expect(page.locator('.workspace-garden .bed-stage')).toHaveAttribute(
    'data-scale',
    'Garden',
  )
  await pause.press('Enter')
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(pause).toHaveAttribute('aria-pressed', 'true', {
    timeout: 20000,
  })
  await expect(page.locator('.workspace-garden .bed-stage')).toHaveAttribute(
    'data-scale',
    'Garden',
  )
  await canvas.evaluate((element) =>
    element.scrollIntoView({ block: 'center' }),
  )
  await expect(canvas).toBeInViewport({ ratio: 0.5 })
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
  const frames = () =>
    page.evaluate(() => (window as TrackedWindow).gardenFrames())
  const paints = async () => {
    // Drain invalidations from mounting, resizing, and changing controls first.
    await page.clock.runFor(96)
    const before = await frames()
    await page.clock.runFor(256)
    return (await frames()) - before
  }
  expect(await paints()).toBe(0)
  await pause.press('Enter')
  await expect(pause).toHaveAttribute('aria-pressed', 'false')
  expect(await paints()).toBeGreaterThan(2)

  const hide = (hidden: boolean) =>
    page.evaluate(
      (value) => (window as TrackedWindow).setGardenHidden(value),
      hidden,
    )
  await hide(true)
  expect(await paints()).toBe(0)
  await hide(false)
  expect(await paints()).toBeGreaterThan(2)

  await page
    .getByRole('button', { name: 'Journey', exact: true })
    .press('Enter')
  await expect(page.getByRole('dialog', { name: 'Journey' })).toBeVisible()
  expect(await paints()).toBe(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Journey' })).toHaveCount(0)
  expect(await paints()).toBeGreaterThan(2)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(pause).toHaveCount(0)
  expect(await paints()).toBe(0)
  await section(page, 'Tasks').press('Enter')
  await expect(canvas).toHaveCount(0)
  expect(await paints()).toBe(0)
})
