// A same-origin handoff keeps the selected video on the device until the user submits the editor form.
async function handoff(mode, operation) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('captainhub-reel-handoff', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('drafts')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('drafts', mode)
      const request = operation(transaction.objectStore('drafts'))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally { db.close() }
}

export function stageReel(file, key = crypto.randomUUID()) {
  return handoff('readwrite', store => store.put(file, key)).then(() => key)
}

export function takeStagedReel(key) {
  return handoff('readwrite', store => {
    const request = store.get(key)
    request.onsuccess = () => store.delete(key)
    return request
  })
}
