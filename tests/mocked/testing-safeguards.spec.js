import { expect, test } from './fixtures.js'

test('mocked browser context blocks unexpected external requests', async ({ page }) => {
  let requestFailed = false
  page.on('requestfailed', (request) => {
    if (request.url() === 'https://example.com/') requestFailed = true
  })

  await expect(page.goto('https://example.com/')).rejects.toThrow()
  expect(requestFailed).toBe(true)
})
