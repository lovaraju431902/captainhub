const targetKey = 'captainhub-google-return'
let pending

export function googleReturnPath() {
  try {
    const saved = sessionStorage.getItem(targetKey)
    const url = saved && new URL(saved, location.origin)
    if (url && url.origin === location.origin) return url.pathname + url.search + url.hash
  } catch {}
  return '/projects'
}

export function googleSignIn(callbackURL) {
  if (pending) return pending
  pending = (async () => {
    const response = await fetch('/api/auth/sign-in/social',{
      method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({provider:'google',callbackURL,disableRedirect:true}),
    })
    const result = await response.json()
    if (!response.ok || !result.url) throw new Error('Google sign-in is unavailable. Check the app’s Google OAuth configuration.')
    try { sessionStorage.setItem(targetKey,callbackURL) } catch {}
    location.assign(result.url)
  })().catch(error => {
    pending = undefined
    throw error
  })
  return pending
}

// Returning with the browser Back button can restore the page without reloading it.
window.addEventListener('pageshow', event => { if (event.persisted) pending = undefined })
