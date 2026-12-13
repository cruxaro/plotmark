import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })

async function add(page: Page, title: string, due?: string) {
  const input = page.getByRole('textbox', { name: 'New task title' })
  await input.fill(title)
  if (due) await page.getByLabel('Due date (optional)').fill(due)
  await input.press('Enter')
  await expect(button(page, `Complete ${title}`)).toBeVisible()
}

test('manages a repeating priority task in Upcoming and the keyboard calendar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 812 })
  await page.clock.setFixedTime(new Date('2026-12-11T18:00:00Z'))
  await page.goto('/')
  await expect(button(page, 'Add')).toBeEnabled()
  await add(page, 'Review the water rota', '2026-12-31')
  await add(page, 'Read the notice')
  await button(page, 'Actions for Review the water rota').click()
  await page.getByRole('menuitem', { name: 'Edit task' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit task' })
  await edit
    .getByRole('combobox', { name: 'Priority', exact: true })
    .selectOption('high')
  await edit
    .getByRole('combobox', { name: 'Repeat', exact: true })
    .selectOption('monthly')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()
  await page
    .getByRole('combobox', { name: 'Priority', exact: true })
    .selectOption('high')
  await expect(button(page, 'Complete Read the notice')).toHaveCount(0)
  await button(page, 'Upcoming').click()
  await expect(button(page, 'Complete Review the water rota')).toBeVisible()
  await button(page, 'Calendar').click()
  const calendar = page.getByRole('region', { name: 'Task calendar' })
  await calendar
    .getByRole('button', { name: /December 31, 2026, 1 task/ })
    .click()
  await expect(button(page, 'Complete Review the water rota')).toBeVisible()
  const selected = calendar.getByRole('button', { pressed: true })
  await selected.press('ArrowRight')
  await expect(
    calendar.getByRole('button', { name: /January 1, 2027, 0 tasks/ }),
  ).toBeFocused()
  await expect(page.getByText('No matching tasks')).toBeVisible()
  await button(page, 'Upcoming').click()
  await button(page, 'Complete Review the water rota').click()
  await expect(page.getByText('Repeats monthly', { exact: true })).toBeVisible()
  await expect(page.locator('time[datetime="2027-01-31"]')).toBeVisible()
  await button(page, 'Undo').click()
  await expect(button(page, 'Complete Review the water rota')).toHaveCount(2)
  await page
    .getByRole('listitem')
    .filter({ has: page.locator('time[datetime="2026-12-31"]') })
    .getByRole('button', { name: 'Complete Review the water rota' })
    .click()
  await expect(button(page, 'Complete Review the water rota')).toHaveCount(1)
  await button(page, 'Calendar').click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(violations).toEqual([])
})

test('exports and validates local backups, restores growth, and undoes deletion', async ({
  page,
}) => {
  await page.goto('/')
  await expect(button(page, 'Add')).toBeEnabled()
  const title = '<em>Water the herbs</em>'
  await add(page, title)
  await button(page, `Complete ${title}`).click()
  await button(page, 'Completed').click()
  await expect(page.getByText(title, { exact: true })).toBeVisible()
  await expect(page.locator('.task-row em')).toHaveCount(0)
  await button(page, 'Workspace data').click()
  const backup = page.getByRole('dialog', { name: 'Workspace data' })
  const downloaded = page.waitForEvent('download')
  await backup.getByRole('button', { name: 'Export backup' }).click()
  const path = await (await downloaded).path()
  const buffer = await readFile(path!)
  expect(JSON.parse(buffer.toString())).toMatchObject({
    format: 'plotmark',
    version: 1,
    history: [{ count: 0 }, { count: 1 }],
  })
  await backup.getByRole('button', { name: 'Close' }).click()
  await button(page, `Actions for ${title}`).click()
  await page.getByRole('menuitem', { name: 'Delete task' }).click()
  await page
    .getByRole('dialog', { name: 'Delete task?' })
    .getByRole('button', { name: 'Delete', exact: true })
    .click()
  await button(page, 'Undo').click()
  await expect(button(page, `Reopen ${title}`)).toBeVisible()
  await add(page, 'Discard this new draft')
  await button(page, 'Workspace data').click()
  const file = backup.getByLabel('Backup file')
  await file.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":999}'),
  })
  await expect(backup.getByRole('alert')).toContainText(
    'invalid or uses an unsupported',
  )
  const malformedUtf8 = Buffer.from(buffer)
  const taskTitleOffset = malformedUtf8.indexOf(title)
  expect(taskTitleOffset).toBeGreaterThan(0)
  malformedUtf8[taskTitleOffset + 4] = 0xff
  await file.setInputFiles({
    name: 'broken-encoding.json',
    mimeType: 'application/json',
    buffer: malformedUtf8,
  })
  await expect(backup.getByRole('alert')).toContainText(
    'invalid or uses an unsupported',
  )
  await expect(
    backup.getByRole('button', { name: 'Replace workspace' }),
  ).toHaveCount(0)
  await file.setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer,
  })
  await expect(backup.getByRole('status')).toContainText(
    '1 task and 1 growth step',
  )
  await backup.getByRole('button', { name: 'Replace workspace' }).click()
  await expect(button(page, 'Complete Discard this new draft')).toHaveCount(0)
  await page.getByRole('link', { name: 'Garden', exact: true }).click()
  await expect(
    page.getByRole('meter', { name: 'Growth in this bed' }),
  ).toHaveAttribute('aria-valuenow', '1')
})

test('reloads the production shell offline and keeps completed work local', async ({
  page,
  context,
}) => {
  const outside: string[] = []
  const response = await page.goto('/')
  const origin = new URL(response!.url()).origin
  page.on('request', (request) => {
    if (
      /^https?:/.test(request.url()) &&
      new URL(request.url()).origin !== origin
    )
      outside.push(request.url())
  })
  expect(response?.headers()['content-security-policy']).toContain(
    "script-src 'self'",
  )
  expect(response?.headers()['permissions-policy']).toContain('camera=()')
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller))
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText(/Offline · Changes are saved/)).toBeVisible()
  await add(page, 'Finish reading offline')
  await button(page, 'Complete Finish reading offline').click()
  await expect(page.getByText(/Task completed/)).toBeVisible()
  await page.getByRole('link', { name: 'Garden', exact: true }).click()
  await expect(
    page.getByRole('meter', { name: 'Growth in this bed' }),
  ).toHaveAttribute('aria-valuenow', '1')
  await page.reload()
  await expect(
    page.getByRole('meter', { name: 'Growth in this bed' }),
  ).toHaveAttribute('aria-valuenow', '1')
  expect(outside).toEqual([])
})
