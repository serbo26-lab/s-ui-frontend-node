import { afterEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n } from '@/locales'
import ConfigConflict from '@/components/ConfigConflict.vue'
import CertProvider from '@/layouts/modals/CertProvider.vue'
import Data from '@/store/modules/data'
import { createCertProvider } from '@/types/tls'
import Tls from './Tls.vue'

vi.mock('notivue', () => ({ push: { error: vi.fn() } }))
enableAutoUnmount(afterEach)
afterEach(() => vi.restoreAllMocks())

const provider = (tag: string) => createCertProvider('tailscale', tag)

function setup() {
  setActivePinia(createPinia())
  const store = Data()
  function load(configStamp: string, ...tags: string[]) {
    const config = { ...store.config, certificate_providers: tags.map(provider) }
    store.setNewData({ config, configStamp })
  }
  load('first', 'A', 'B')
  const write = vi.spyOn(store, 'save').mockResolvedValue(false)
  const page = shallowMount(Tls, {
    global: {
      plugins: [createVuetify({ components }), i18n],
      renderStubDefaultSlot: true,
      stubs: { CertProviderVue: false, VDialog: { template: '<div />' } },
    },
  })
  const button = (icon: string) => page.get('[icon="mdi-' + icon + '"]')
  const overlay = () => page.getComponent(components.VOverlay)
  const editor = () => page.getComponent(CertProvider)
  const reload = () => page.getComponent(ConfigConflict).vm.$emit('reload')
  return { page, load, write, button, overlay, editor, reload }
}

it.each([['removal', ['B']], ['reordering', ['B', 'A']], ['replacement', ['A', 'B']]] as const)(
  'requires fresh confirmation after provider %s and explicit reload', async (_, tags) => {
    const { load, write, button, overlay, reload } = setup()
    await button('file-remove').trigger('click')
    expect(overlay().props('modelValue')).toBe(true)
    load('second', ...tags)
    await nextTick()
    reload()
    await nextTick()
    if (overlay().props('modelValue')) await overlay().get('[color="error"]').trigger('click')
    expect(write).not.toHaveBeenCalled()
    expect(overlay().props('modelValue')).toBe(false)
    await button('file-remove').trigger('click')
    await overlay().get('[color="error"]').trigger('click')
    expect(write).toHaveBeenCalledExactlyOnceWith('config', 'set', {
      certificate_providers: tags.slice(1).map(provider),
    }, undefined, 'second')
  },
)

it.each(['file-edit', 'content-duplicate', 'file-remove'])(
  'ignores a delayed %s event between reload and the next render', async icon => {
    const { load, write, button, overlay, editor, reload } = setup()
    load('second', 'B')
    await nextTick()
    const old = button(icon)
    reload()
    await old.trigger('click')
    expect(editor().props('visible')).toBe(false)
    expect(overlay().props('modelValue')).toBe(false)
    expect(write).not.toHaveBeenCalled()
  },
)

it('rejects a late confirmation from the previous draft before the view updates', async () => {
  const { load, write, button, overlay, reload } = setup()
  await button('file-remove').trigger('click')
  const yes = overlay().get('[color="error"]')
  load('second', 'B')
  await nextTick()
  reload()
  await yes.trigger('click')
  expect(write).not.toHaveBeenCalled()
})

it('rechecks TLS references acquired after opening the confirmation', async () => {
  const { write, button, overlay } = setup()
  await button('file-remove').trigger('click')
  const yes = overlay().get('[color="error"]')
  Data().setNewData({ tls: [{ id: 1, name: 'profile', client: {}, server: { certificate_provider: 'A' } }] })
  await yes.trigger('click')
  expect(write).not.toHaveBeenCalled()
})

it('keeps unsaved edits on conflict but discards the old editor on reload', async () => {
  const { load, write, button, editor, reload } = setup()
  await button('file-edit').trigger('click')
  const previous = editor()
  load('second', 'B')
  await nextTick()
  expect(previous.props('visible')).toBe(true)
  expect(previous.props('stale')).toBe(true)
  previous.vm.$emit('save', provider('edited-A'))
  await flushPromises()
  expect(write).not.toHaveBeenCalled()
  reload()
  previous.vm.$emit('save', provider('edited-A'))
  await flushPromises()
  expect(write).not.toHaveBeenCalled()
  expect(editor().props('visible')).toBe(false)
  await button('file-edit').trigger('click')
  expect(editor().vm.provider).toEqual(provider('B'))
  previous.vm.$emit('save', provider('edited-A'))
  await flushPromises()
  expect(write).not.toHaveBeenCalled()
  editor().vm.$emit('save', provider('edited-B'))
  expect(write).toHaveBeenCalledExactlyOnceWith('config', 'set', {
    certificate_providers: [provider('edited-B')],
  }, undefined, 'second')
})

it('ignores a previous editor after reopening and can add a new provider', async () => {
  const { page, write, button, editor } = setup()
  await button('file-edit').trigger('click')
  const previous = editor()
  expect(previous.vm.provider).toEqual(provider('A'))
  previous.vm.closeModal()
  await nextTick()
  await page.findAll('[color="primary"]').at(-1)!.trigger('click')
  expect(editor().props('index')).toBe(-1)
  expect(editor().vm.provider).toMatchObject({ type: 'acme', tag: expect.stringMatching(/^cert-/) })
  previous.vm.saveChanges()
  expect(write).not.toHaveBeenCalled()
  editor().vm.provider = provider('C')
  editor().vm.saveChanges()
  expect(write).toHaveBeenCalledExactlyOnceWith('config', 'set', {
    certificate_providers: ['A', 'B', 'C'].map(provider),
  }, undefined, 'first')
})

it('does not accept an old click after cancelling and reopening a delete dialog', async () => {
  const { write, button, overlay } = setup()
  await button('file-remove').trigger('click')
  const oldYes = overlay().get('[color="error"]')
  await overlay().get('[color="success"]').trigger('click')
  await button('file-remove').trigger('click')
  await oldYes.trigger('click')
  expect(write).not.toHaveBeenCalled()
  expect(overlay().props('modelValue')).toBe(true)
  await overlay().get('[color="error"]').trigger('click')
  expect(write).toHaveBeenCalledExactlyOnceWith('config', 'set', {
    certificate_providers: [provider('B')],
  }, undefined, 'first')
})

it('clones the newly selected provider without overwriting existing tags', async () => {
  const { load, write, button, reload } = setup()
  load('second', 'B', 'B-copy')
  await nextTick()
  reload()
  await nextTick()
  await button('content-duplicate').trigger('click')
  expect(write).toHaveBeenCalledExactlyOnceWith('config', 'set', {
    certificate_providers: ['B', 'B-copy', 'B-copy-copy'].map(provider),
  }, undefined, 'second')
})
