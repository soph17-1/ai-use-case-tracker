import { expect, test as base } from '@playwright/test'

const localHosts = new Set(['localhost', '127.0.0.1'])

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.protocol === 'http:' && localHosts.has(url.hostname)) {
        await route.fallback()
        return
      }
      await route.abort('blockedbyclient')
    })
    await use(page)
  },
})

export { expect }
