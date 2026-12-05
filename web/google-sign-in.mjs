export async function googleSignIn(callbackURL) {
  const response=await fetch('/api/auth/sign-in/social',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({provider:'google',callbackURL,disableRedirect:true})})
  const result=await response.json()
  if (!response.ok || !result.url) throw new Error('Google sign-in is unavailable. Check the app’s Google OAuth configuration.')
  location.assign(result.url)
}
