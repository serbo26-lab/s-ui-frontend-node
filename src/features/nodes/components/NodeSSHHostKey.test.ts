import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { i18n } from '@/locales'
import Http from '@/plugins/httputil'
import NodeSSHHostKey from '@/features/nodes/dialogs/NodeSSHHostKey.vue'

const stub = { props: ['modelValue', 'disabled'], template: '<div><slot /></div>' }
const global = {
  plugins: [i18n], renderStubDefaultSlot: true,
  stubs: Object.fromEntries(['VDialog', 'VCard', 'VCardTitle', 'VDivider', 'VCardText', 'VTextField', 'VAlert', 'VCardActions', 'VSpacer', 'VBtn'].map(name => [name, { ...stub, name }])),
}
const observed = (key: string) => ({ success: true, msg: '', obj: { key, fingerprint: `SHA256:${key}` } })
afterEach(() => vi.restoreAllMocks())

it('discovers only a public host key and waits for explicit confirmation', async () => {
  const post = vi.spyOn(Http, 'post').mockResolvedValue(observed('test-only-host-key'))
  const target = { ip: '192.0.2.10', ssh_port: 22 }
  const wrapper = mount(NodeSSHHostKey, { props: { target }, global })
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/node-ssh-host-key', { data: JSON.stringify(target) })
  expect(wrapper.emitted('confirm')).toBeUndefined()
  wrapper.findAllComponents({ name: 'VBtn' }).at(-1)!.vm.$emit('click')
  expect(wrapper.emitted('confirm')![0]).toEqual(['test-only-host-key'])
  wrapper.unmount()
})

it('cannot confirm a late key for an earlier address', async () => {
  let first!: (value: ReturnType<typeof observed>) => void
  let second!: (value: ReturnType<typeof observed>) => void
  vi.spyOn(Http, 'post')
    .mockReturnValueOnce(new Promise(resolve => { first = resolve }))
    .mockReturnValueOnce(new Promise(resolve => { second = resolve }))
  const wrapper = mount(NodeSSHHostKey, { props: { target: { ip: '192.0.2.10', ssh_port: 22 } }, global })
  await wrapper.setProps({ target: { ip: '192.0.2.11', ssh_port: 22 } })
  first(observed('test-only-old-key'))
  await flushPromises()
  const confirm = wrapper.findAllComponents({ name: 'VBtn' }).at(-1)!
  expect(confirm.props('disabled')).toBe(true)
  confirm.vm.$emit('click')
  expect(wrapper.emitted('confirm')).toBeUndefined()
  second(observed('test-only-new-key'))
  await flushPromises()
  confirm.vm.$emit('click')
  expect(wrapper.emitted('confirm')![0]).toEqual(['test-only-new-key'])
  wrapper.unmount()
})
