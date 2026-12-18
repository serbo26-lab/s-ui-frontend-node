import { afterEach, describe, expect, it, vi } from 'vitest'
import { push } from 'notivue'
import api from './api'
import HttpUtils from './httputil'
import { i18n, languages } from '@/locales'

vi.mock('notivue', () => ({ push: { error: vi.fn() } }))

const originalLocale = i18n.global.locale.value
afterEach(() => {
  i18n.global.locale.value = originalLocale
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

async function reject(url: string, msg: string) {
  vi.spyOn(api, 'post').mockResolvedValueOnce({ data: { success: false, msg, obj: null } })
  expect((await HttpUtils.post(url, {})).success).toBe(false)
  expect(push.error).toHaveBeenCalledTimes(1)
  return vi.mocked(push.error).mock.calls[0][0]
}

describe('sign-in notifications', () => {
  it.each(languages)('hides the address and explains a temporary lockout in $value', async ({ value }) => {
    i18n.global.locale.value = value as typeof i18n.global.locale.value
    expect(i18n.global.te('login.rejected', value)).toBe(true)
    expect(i18n.global.te('login.locked', value)).toBe(true)
    const notification = await reject('api/login', ': wrong user or password! IP: 2001:db8::1')
    expect(notification).toMatchObject({ message: i18n.global.t('login.rejected') })
    vi.clearAllMocks()
    const locked = await reject('api/login', ': too many failed attempts, try again in 13 minute(s)')
    expect(locked).toMatchObject({ message: i18n.global.t('login.locked', { minutes: '13' }) })
    expect(JSON.stringify(locked)).toContain('13')
  })

  it('accepts a legacy reply without a prefix', async () => {
    expect(await reject('api/login', 'wrong user or password! IP: 192.0.2.1'))
      .toMatchObject({ message: i18n.global.t('login.rejected') })
  })

  it.each([['api/login', 'session setup failed'], ['api/save', 'wrong user or password!']])(
    'keeps unrelated failures on %s intact', async (url, message) => {
      expect(await reject(url, message)).toMatchObject({ message })
    },
  )
})
