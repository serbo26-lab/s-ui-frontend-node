import { expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { useDialogSave } from './useDialogSave'

it('separates pending requests from different openings and rejects duplicate submissions', async () => {
  const dialog = reactive({ visible: true })
  const { saving, saveDialog } = useDialogSave(dialog)
  const first = Promise.withResolvers<boolean>()
  const second = Promise.withResolvers<boolean>()
  const write = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
  const close = vi.fn()
  const original = saveDialog(write, close)
  await saveDialog(write, close)
  expect(write).toHaveBeenCalledTimes(1)
  dialog.visible = false
  await saveDialog(write, close)
  expect(write).toHaveBeenCalledTimes(1)
  dialog.visible = true
  expect(saving.value).toBe(false)
  const next = saveDialog(write, close)
  first.resolve(true)
  await original
  expect(close).not.toHaveBeenCalled()
  expect(saving.value).toBe(true)
  second.resolve(true)
  await next
  expect(close).toHaveBeenCalledTimes(1)
  expect(saving.value).toBe(false)
})

it('allows retry on refusal or transport error', async () => {
  const { saving, saveDialog } = useDialogSave(reactive({ visible: true }))
  const close = vi.fn()
  await saveDialog(async () => false, close)
  expect(saving.value).toBe(false)
  await expect(saveDialog(async () => { throw new Error('offline') }, close)).rejects.toThrow('offline')
  expect(saving.value).toBe(false)
  expect(close).not.toHaveBeenCalled()
})
