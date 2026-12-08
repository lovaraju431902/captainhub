import './pricing.css'
import './billing.css'
import {pricingCards,pricingFeatures,creditRules,trialCredits} from '../shared/billing.mjs'
import {googleSignIn} from './google-sign-in.mjs'

const status=document.getElementById('billing-status')
const signIn=document.getElementById('google-signin')
const testNotice=document.getElementById('billing-test-notice')
const format=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0})
let wallet, busy=false, checkoutScript
const dashboard=location.pathname.replace(/\/$/,'')==='/dashboard'
const pagePath=dashboard?'/dashboard':'/billing'
const requestedPack=new URLSearchParams(location.search).get('pack')
document.getElementById('wallet-dashboard').hidden=!dashboard
document.querySelector(`.billing-navbar a[href="${pagePath}"]`).setAttribute('aria-current','page')
if (dashboard) {
  document.title='Dashboard · CaptainHub'
  document.body.classList.add('dashboard-page')
  const heading=document.createElement('h2')
  heading.id='pricing-title'
  heading.textContent='Credit packs'
  document.getElementById('pricing-title').replaceWith(heading)
}
async function request(url,body) {
  const response=await fetch(url,body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {})
  if (response.status===401) return null
  const data=await response.json()
  if (!response.ok) throw Object.assign(new Error(data.error||'The request failed.'),{status:response.status})
  return data
}
function loadCheckout() {
  if (!checkoutScript) checkoutScript=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='https://checkout.razorpay.com/v1/checkout.js'
    script.onload=resolve
    script.onerror=()=>{checkoutScript=undefined;script.remove();reject(new Error('Could not load Razorpay checkout.'))}
    document.head.append(script)
  })
  return checkoutScript
}
const cards=document.getElementById('packs')
cards.innerHTML=pricingCards.map(pack=>`<article class="price-card" data-plan="${pack.id}"><span class="price-icon" aria-hidden="true">${pack.name[0]}</span>
  ${pack.id==='creator'?'<span class="price-badge">Best for creators</span>':''}<h3>${pack.name}</h3><p>${pack.description}</p>
  <strong>${format.format(pack.amount/100)}</strong><small>${pack.credits} credits · ${pack.amount?'one-time pack':'new account'}</small>
  <ul class="price-features">${pricingFeatures(pack).map(feature=>'<li>'+feature+'</li>').join('')}</ul>
  ${pack.amount?`<button class="price-action" type="button" data-pack="${pack.id}">Buy credits</button>`:'<a class="price-action" href="/studio?action=account">Start free</a>'}</article>`).join('')
document.getElementById('credit-rates').innerHTML=creditRules.map(rule=>'<li>'+rule+'</li>').join('')
function render() {
  signIn.hidden=Boolean(wallet)
  testNotice.hidden=wallet?.checkoutMode!=='test'
  for (const button of cards.querySelectorAll('button')) button.disabled=busy || Boolean(wallet?.unlimitedCredits)
  document.getElementById('account-name').textContent=wallet?.account.name || 'Sign in to view'
  document.getElementById('account-email').textContent=wallet?.account.email || ''
  document.getElementById('account-initial').textContent=wallet?.account.name?.trim().slice(0,1).toUpperCase() || 'CH'
  const latest=wallet?.latestPack
  const plan=pricingCards.find(pack=>pack.id===latest?.pack)
  document.getElementById('account-plan').textContent=wallet?.unlimitedCredits ? 'Administrator' : plan?.name || (wallet?'Free':'—')
  document.getElementById('account-credits').textContent=wallet?.unlimitedCredits ? 'Unlimited' : wallet?.balance ?? '—'
  document.getElementById('purchase-summary').textContent=latest
    ? latest.credits+' credits purchased on '+new Date(latest.paidAt).toLocaleDateString()
    : wallet?'No paid packs yet':''
}
async function refresh(message) {
  wallet=await request('/api/billing')
  render()
  status.textContent=message || (wallet?.unlimitedCredits ? 'Unlimited credits included with your administrator account.'
    : wallet ? `${wallet.balance} credits available.${wallet.checkoutReady?'':' Checkout is currently unavailable.'}`
      : `Sign in with Google. New accounts start with ${trialCredits} credits.`)
}
async function signInFor(pack) {
  const config=await request('/api/config')
  if (!config?.google) throw new Error('Google sign-in is unavailable until the site administrator configures it.')
  await googleSignIn(pagePath+(pack?'?pack='+encodeURIComponent(pack):''))
}
signIn.onclick=()=>signInFor().catch(error=>{status.textContent=error.message})
const initialRefresh=refresh()
async function buy(pack) {
  if (busy) return
  busy=true
  render()
  try {
    await initialRefresh
    if (!wallet) {await signInFor(pack);return}
    if (wallet.unlimitedCredits) {busy=false;render();return}
    if (!wallet.checkoutReady) throw new Error('Checkout is unavailable until the site administrator configures Razorpay.')
    const order=await request('/api/billing/orders',{pack})
    if (!order) throw new Error('Sign in again to buy credits.')
    await loadCheckout()
    const checkout=new window.Razorpay({key:order.key,order_id:order.orderId,amount:order.amount,currency:order.currency,
      name:'CaptainHub',description:order.description,modal:{ondismiss:()=>{busy=false;void refresh().catch(error=>{status.textContent=error.message})}},
      handler:async payment=>{
        try {
          const details={orderId:payment.razorpay_order_id,paymentId:payment.razorpay_payment_id,signature:payment.razorpay_signature}
          let result
          for (let attempt=0;attempt<5;attempt++) {
            try {result=await request('/api/billing/verify',details);break}
            catch(error) {
              if (error.status!==409 || attempt===4) throw error
              status.textContent='Waiting for Razorpay to capture the payment…'
              await new Promise(resolve=>setTimeout(resolve,1500))
            }
          }
          await refresh(result ? `Payment confirmed. ${result.balance} credits available.` : 'Sign in again to check your balance.')
        } catch(error) {status.textContent=error.message}
        finally {busy=false;render()}
      },
    })
    checkout.open()
  } catch(error) {status.textContent=error.message;busy=false;render()}
}
cards.onclick=event=>{
  const button=event.target.closest('[data-pack]')
  if (button) void buy(button.dataset.pack)
}
void initialRefresh.then(()=>{
  if (wallet && pricingCards.some(pack=>pack.amount && pack.id===requestedPack)) {
    history.replaceState(null,'',pagePath)
    if (!wallet.unlimitedCredits) void buy(requestedPack)
  }
}).catch(error=>{status.textContent=error.message})
