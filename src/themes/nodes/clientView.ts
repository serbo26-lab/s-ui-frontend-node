import { ref } from 'vue'

export type ClientView = 'tiles' | 'rows'
export const clientViewStorageKey = 'sui.nodes.clients.view.v1'

export function loadClientView(storage?: Pick<Storage, 'getItem'>): ClientView {
  try {
    return (storage ?? localStorage).getItem(clientViewStorageKey) === 'rows' ? 'rows' : 'tiles'
  } catch {
    return 'tiles'
  }
}

export function persistClientView(view: ClientView, storage?: Pick<Storage, 'setItem'>): void {
  try {
    (storage ?? localStorage).setItem(clientViewStorageKey, view)
  } catch {
    // Keep the selected layout usable when browser storage is unavailable.
    return
  }
}

export function useClientView() {
  const clientView = ref(loadClientView())
  function setClientView(view: ClientView) {
    clientView.value = view
    persistClientView(view)
  }
  return { clientView, setClientView }
}
