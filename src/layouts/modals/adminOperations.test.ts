import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { ref } from 'vue'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Admins from '@/views/Admins.vue'
import Admin from './Admin.vue'
import Changes from './Changes.vue'
import Token from './Token.vue'

const global = { plugins: [createVuetify({ components }), i18n], provide: { loading: ref(false) }, renderStubDefaultSlot: true }
const ok = { success: true, msg: '', obj: null }

afterEach(() => vi.restoreAllMocks())

it('refreshes the credential card after a rename without appending another row', async () => {
  const user = (username: string) => ({ ...ok, obj: [{ id: 1, username, lastLogin: '' }] })
  vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(user('previous')).mockResolvedValueOnce(user('updated'))
  vi.spyOn(HttpUtils, 'post').mockResolvedValue(ok)
  const view = shallowMount(Admins, { global })
  await flushPromises()
  const actors = () => view.getComponent(Changes).props('admins')
  expect(actors()).toEqual(['previous'])
  view.getComponent(Admin).vm.$emit('save', { id: 1, newUsername: 'updated' })
  await flushPromises()
  expect(actors()).toEqual(['updated'])
  view.unmount()
})

it('reads the change actor and only applies the latest filter response, including failures', async () => {
  const held = Promise.withResolvers<typeof ok>()
  const row = { actor: 'operator', id: 3, dateTime: 123, key: 'settings', action: 'set' }
  vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(held.promise)
    .mockResolvedValueOnce({ ...ok, obj: [row] }).mockResolvedValueOnce({ ...ok, success: false })
  const view = shallowMount(Changes, { global, props: { visible: false, admins: [], actor: '' } })
  await view.setProps({ visible: true })
  await view.vm.loadData()
  held.resolve(ok)
  await flushPromises()
  expect(view.vm.changesHeaders.map(item => item.key)).toContain('actor')
  expect(view.vm.changes).toEqual([row])
  await view.vm.loadData()
  expect(view.vm.changes).toEqual([])
  expect(view.vm.loading).toBe(false)
  view.unmount()
})

it('clears the copy prompt for a revoked token and preserves it when deleting a previous token', async () => {
  vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce({ ...ok, obj: [{ id: 1 }] }).mockResolvedValue(ok)
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValueOnce({ ...ok, obj: 'fixture' }).mockResolvedValue(ok)
  const view = shallowMount(Token, { global, props: { visible: false } })
  await view.setProps({ visible: true })
  await flushPromises()
  view.vm.showAddToken()
  await Promise.all([view.vm.addToken(), view.vm.addToken()])
  expect(post).toHaveBeenCalledTimes(1)
  await view.vm.deleteToken(1)
  expect(view.vm.newToken.token).toBe('fixture')
  await view.vm.deleteToken(2)
  expect(view.vm.newToken.token).toBe('')
  view.unmount()
})
