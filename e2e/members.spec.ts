import { expect, test } from '@playwright/test'
import { NEWEST_MEMBER_NAME } from './harness/memberSortCases'
import { goTo, isPhone, openWorkspace } from './support'

test.beforeEach(async ({ page }) => {
  await openWorkspace(page)
  await goTo(page, 'Members')
})

const rowCount = (page: import('@playwright/test').Page) =>
  page.getByRole('table', { name: 'Members' }).locator('tbody tr').count()

test('search narrows the list as you type', async ({ page }) => {
  const before = await rowCount(page)

  await page.getByRole('searchbox', { name: /search/i }).fill('Alexandria')

  await expect.poll(() => rowCount(page)).toBe(1)
  expect(before).toBeGreaterThan(1)
})

test('the status chips switch between active, everyone and ex-members', async ({ page }) => {
  const status = page.getByRole('group', { name: 'Status' })

  await status.getByRole('button', { name: 'Ex-members' }).click()
  await expect(status.getByRole('button', { name: 'Ex-members' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('table', { name: 'Members' })).toContainText('Former Member')
  await expect.poll(() => rowCount(page)).toBe(1)

  await status.getByRole('button', { name: 'All' }).click()
  await expect.poll(() => rowCount(page)).toBeGreaterThan(1)
})

test('a member opens, shows a working LinkedIn link, and goes back', async ({ page }) => {
  await page.getByRole('button', { name: /^Alexandria-Konstantina/ }).click()

  await expect(
    page.getByRole('link', { name: 'www.linkedin.com/in/member-without-scheme' }),
  ).toHaveAttribute('href', 'https://www.linkedin.com/in/member-without-scheme')

  await page.getByRole('button', { name: /back to members/i }).click()
  await expect(page.getByRole('table', { name: 'Members' })).toBeVisible()
})

test.describe('the member page', () => {
  test.beforeEach(async ({ page }) => {
    await page.getByRole('button', { name: /^Alexandria-Konstantina/ }).click()
    await expect(page.getByRole('button', { name: /back to members/i })).toBeVisible()
  })

  test('offers LinkedIn, WhatsApp, Call and Email as working quick buttons', async ({ page }) => {
    const main = page.getByRole('main')

    await expect(main.getByRole('link', { name: 'LinkedIn', exact: true })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/member-without-scheme',
    )
    await expect(main.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/972500000000',
    )
    await expect(main.getByRole('link', { name: 'Call' })).toHaveAttribute(
      'href',
      'tel:+972500000000',
    )
    await expect(main.getByRole('link', { name: 'Email', exact: true })).toHaveAttribute(
      'href',
      /^mailto:averyvery/,
    )
  })

  test('copies one field, and everything at once', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])

    await page.getByRole('button', { name: 'Copy phone' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('050-000-0000')

    await page.getByRole('button', { name: 'Copy linkedin' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'https://www.linkedin.com/in/member-without-scheme',
    )

    await page.getByRole('button', { name: 'Copy all contact details' }).click()
    const summary = await page.evaluate(() => navigator.clipboard.readText())
    expect(summary.split('\n')[0]).toMatch(/^Alexandria-Konstantina/)
    expect(summary).toContain('Phone: 050-000-0000')
    expect(summary).toContain('LinkedIn: https://www.linkedin.com/in/member-without-scheme')
  })
})

test.describe('filtering by how many events someone has been to', () => {
  const eventChips = (page: import('@playwright/test').Page) =>
    page.getByRole('group', { name: 'Events attended' })

  test('lists only the members who have been to the chosen number of events', async ({ page }) => {
    await eventChips(page).getByRole('button', { name: /^1 event/ }).click()

    await expect.poll(() => rowCount(page)).toBe(1)
    await expect(page.getByRole('table', { name: 'Members' })).toContainText('Twice Applied Member')

    await eventChips(page).getByRole('button', { name: /^No events/ }).click()
    await expect.poll(() => rowCount(page)).toBeGreaterThan(1)
    await expect(page.getByRole('table', { name: 'Members' })).not.toContainText(
      'Twice Applied Member',
    )
  })

  test('copies the emails of the filtered list, ready for Gmail', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await eventChips(page).getByRole('button', { name: /^1 event/ }).click()
    await expect.poll(() => rowCount(page)).toBe(1)

    await page.getByRole('button', { name: 'Copy 1 email' }).click()

    await expect(page.getByRole('button', { name: 'Copied 1 email' })).toBeVisible()
    expect(await page.evaluate(async () => await navigator.clipboard.readText())).toBe(
      'lead5@example.com',
    )
  })

  test('the event chips and the copy button are big enough for a thumb', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 1280) >= 768, 'touch target sizes are a phone concern')

    const targets = [
      ...(await eventChips(page).getByRole('button').all()),
      page.getByRole('button', { name: /^Copy \d+ emails?$/ }),
    ]
    for (const target of targets) {
      const box = await target.boundingBox()
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44)
    }
  })
})

test.describe('gender, date joined and export', () => {
  const genders = (page: import('@playwright/test').Page) => page.getByRole('group', { name: 'Gender' })

  test('the gender filter narrows the list to the chosen answer', async ({ page }) => {
    const before = await rowCount(page)

    await genders(page).getByRole('button', { name: /^Women/ }).click()

    await expect(genders(page).getByRole('button', { name: /^Women/ })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => rowCount(page)).toBeLessThan(before)
    await expect(page.getByRole('table', { name: 'Members' })).toContainText(NEWEST_MEMBER_NAME)
  })

  test('sorting by newest puts the latest joiner first and says when everybody joined', async ({ page }) => {
    await page
      .getByRole('group', { name: 'Sort by' })
      .getByRole('button', { name: 'Newest members first' })
      .click()

    const firstRow = page.getByRole('table', { name: 'Members' }).locator('tbody tr').first()
    await expect(firstRow).toContainText(NEWEST_MEMBER_NAME)
    await expect(firstRow).toContainText('Joined 30 Nov 2026')
  })

  test('the filter and sort controls are big enough for a thumb', async ({ page }) => {
    test.skip(!isPhone(page), 'touch target sizes are a phone concern')

    for (const name of ['Gender', 'Sort by']) {
      for (const cell of await page.getByRole('group', { name }).getByRole('button').all()) {
        const box = await cell.boundingBox()
        expect(box?.height ?? 0, (await cell.textContent()) ?? '').toBeGreaterThanOrEqual(44)
      }
    }
  })

  test('exporting makes a new Google Sheet of the members on screen and links to it', async ({ page }) => {
    await genders(page).getByRole('button', { name: /^Women/ }).click()
    const exportButton = page.getByRole('button', { name: /^Export \d+ members? to Google Sheets$/ })

    await exportButton.click()

    const link = page.getByRole('link', { name: /^PrideTech members · Active · Women · / })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', /^https:\/\/docs\.google\.com\/spreadsheets\/d\//)
    await expect(link).toHaveAttribute('target', '_blank')
  })
})
