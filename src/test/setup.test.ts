import { expect, it } from 'vitest'

it('les tests tournent en UTC (voir src/test/setup.ts)', () => {
  expect(new Date(2026, 11, 9, 3, 30).toISOString()).toBe('2026-12-09T03:30:00.000Z')
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('UTC')
})
