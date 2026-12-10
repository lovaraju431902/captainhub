import React, {useState, type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowDown, ArrowDownRight, ArrowUpRight, Check, CircleHelp, Clipboard, Cloud, Database, Globe, HardDrive, KeyRound, Server, Terminal} from 'lucide-react'
import {Accordion, AccordionContent, AccordionItem, AccordionTrigger} from './components/ui/accordion'
import {Alert, AlertDescription, AlertTitle} from './components/ui/alert'
import {Badge} from './components/ui/badge'
import {Button} from './components/ui/button'
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from './components/ui/card'
import {Tabs, TabsContent, TabsList, TabsTrigger} from './components/ui/tabs'
import './theme.css'
import './deploy-guide.css'

const repo='https://github.com/lovaraju431902/captainhub'
const live='https://earningblgs.xyz'
const chapters=[
  ['zip','ZIP download & extract'],['server','Hetzner server'],['credentials','Credentials'],['dns','Domain & DNS'],
  ['launch','Docker & HTTPS'],['verify','Test the live app'],['maintain','Updates & troubleshooting'],
]

const docker='docker compose --env-file .env -f compose.yaml -f compose.supabase.yaml'
const env=[
  'NODE_ENV=production','PUBLIC_PORT=3000','BETTER_AUTH_URL=https://earningblgs.xyz','TRUST_PROXY=1',
  'BETTER_AUTH_SECRET=','DATABASE_URL=','RABBITMQ_PASSWORD=','REDIS_PASSWORD=','',
  'STORAGE_DRIVER=r2','R2_ACCOUNT_ID=','R2_BUCKET=','R2_ACCESS_KEY_ID=','R2_SECRET_ACCESS_KEY=','',
  'OPENAI_API_KEY=','GOOGLE_CLIENT_ID=','GOOGLE_CLIENT_SECRET=','ADMIN_EMAIL=','',
  '# Optional until payment testing','RAZORPAY_KEY_ID=','RAZORPAY_KEY_SECRET=','RAZORPAY_WEBHOOK_SECRET=','',
  '# For the 2-vCPU Hetzner server','RENDER_FRAME_CONCURRENCY=2',
]

function Ref({href,children}:{href:string,children:ReactNode}) {
  return <a className="guide-ref" href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight aria-hidden="true"/></a>
}

function Command({label,lines}:{label:string,lines:string[]}) {
  const [status,setStatus]=useState('')
  const value=lines.join('\n')
  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable')
      await navigator.clipboard.writeText(value)
      setStatus('Copied')
    } catch {
      const input=document.createElement('textarea')
      input.value=value
      input.className='guide-copy-buffer'
      input.setAttribute('aria-label','Commands')
      document.body.append(input)
      input.select()
      let copied=false
      try {copied=document.execCommand('copy')} catch {}
      input.remove()
      if (!copied) {
        const code=document.getElementById(label.replace(/[^a-z0-9]/gi,'-')+'-commands')
        if (code) {
          const range=document.createRange()
          range.selectNodeContents(code)
          const selection=window.getSelection()
          selection?.removeAllRanges()
          selection?.addRange(range)
        }
      }
      setStatus(copied?'Copied':'Selected. Press Ctrl+C or Cmd+C.')
    }
  }
  return <div className="guide-command">
    <div className="guide-command-head"><span><Terminal aria-hidden="true"/>{label}</span>
      <Button type="button" variant="outline" size="sm" onClick={copy} aria-label={'Copy '+label}>
        {status==='Copied'?<Check data-icon="inline-start"/>:<Clipboard data-icon="inline-start"/>}{status==='Copied'?'Copied':'Copy'}
      </Button>
    </div>
    <pre tabIndex={0} aria-label={label}><code id={label.replace(/[^a-z0-9]/gi,'-')+'-commands'}>{value}</code></pre>
    <span className="guide-copy-status" role="status">{status}</span>
  </div>
}

function Step({id,title,children}:{id:string,title:string,children:ReactNode}) {
  const number=chapters.findIndex(([key])=>key===id)+1
  return <section id={id} className="guide-step" aria-labelledby={id+'-heading'}>
    <header className="guide-step-head"><Badge variant="secondary">Step {number}</Badge><h2 id={id+'-heading'}>{title}</h2></header>
    <div className="guide-step-content">{children}</div>
  </section>
}

function DeploymentMap() {
  return <div className="guide-map" aria-label="Deployment architecture">
    <div><span className="guide-map-icon"><Globe/></span><strong>Namecheap → Hetzner DNS</strong><small>Domain and A record</small></div>
    <ArrowDownRight className="guide-map-arrow" aria-hidden="true"/>
    <div><span className="guide-map-icon"><Server/></span><strong>Hetzner VPS + Caddy</strong><small>HTTPS, app and Docker workers</small></div>
    <ArrowDownRight className="guide-map-arrow" aria-hidden="true"/>
    <div><span className="guide-map-icon"><Cloud/></span><strong>Supabase + Cloudflare R2</strong><small>Postgres data and private video storage</small></div>
  </div>
}

function Guide() {
  return <div className="guide-page">
    <a className="guide-skip" href="#zip">Skip to guide</a>
    <header className="guide-nav">
      <div className="guide-container guide-nav-inner">
        <a href="#top" className="guide-brand"><span><Terminal aria-hidden="true"/></span>CaptainHub <small>Docs</small></a>
        <Button variant="outline" size="sm" asChild><a href={repo} target="_blank" rel="noreferrer">Source code<ArrowUpRight data-icon="inline-end"/></a></Button>
      </div>
    </header>
    <main id="top" className="guide-container">
      <header className="guide-hero">
        <div>
          <Badge variant="secondary">Hetzner deployment · Teluglish</Badge>
          <h1>ZIP nundi<br/>live SaaS varaku.</h1>
          <p>CaptainHub ni Hetzner lo Docker tho run cheyyi. Domain, HTTPS, Google sign-in, video storage, and payment testing varaku setup ikkade undi.</p>
          <Button size="lg" asChild><a href="#zip">Start with the ZIP<ArrowDown data-icon="inline-end"/></a></Button>
        </div>
        <figure className="guide-hero-media">
          <img src="/landing-creators.webp" alt="CaptainHub creator video previews" width="1200" height="760"/>
          <figcaption><HardDrive aria-hidden="true"/> CaptainHub caption editor</figcaption>
        </figure>
      </header>
      <div className="guide-layout">
        <aside className="guide-sidebar">
          <nav aria-label="On this page">
            <h2>On this page</h2>
            <ol>{chapters.map(([id,label])=><li key={id}><a href={'#'+id}>{label}</a></li>)}</ol>
          </nav>
        </aside>
        <div className="guide-main">
          <Step id="zip" title="Download & extract the ZIP">
            <p>GitHub lo <strong>Code → Download ZIP</strong> click cheyyi. ZIP unna folder lo terminal open chesi, nee OS tab select cheyyi. Commands <code>captainhub-main.zip</code> filename ni use chestayi.</p>
            <Ref href={repo+'/archive/refs/heads/main.zip'}>Download CaptainHub ZIP</Ref>
            <Tabs defaultValue="windows">
              <TabsList aria-label="Choose your computer terminal">
                <TabsTrigger value="windows">PowerShell</TabsTrigger>
                <TabsTrigger value="cmd">Windows CMD</TabsTrigger>
                <TabsTrigger value="unix">macOS / Linux</TabsTrigger>
              </TabsList>
              <TabsContent value="windows"><Command label="PowerShell · Extract ZIP" lines={[
                'Expand-Archive .\\captainhub-main.zip .\\captainhub-source',
                'Set-Location .\\captainhub-source\\captainhub-main',
                'Get-Item compose.yaml, compose.supabase.yaml, Dockerfile, start.sh',
              ]}/></TabsContent>
              <TabsContent value="cmd"><Command label="Command Prompt · Extract ZIP" lines={[
                'mkdir captainhub-source &&',
                'tar -xf captainhub-main.zip -C captainhub-source &&',
                'cd /d captainhub-source\\captainhub-main &&',
                'dir compose*.yaml Dockerfile start.sh',
              ]}/></TabsContent>
              <TabsContent value="unix"><Command label="Terminal · Extract ZIP" lines={[
                'unzip captainhub-main.zip -d captainhub-source',
                'cd captainhub-source/captainhub-main',
                'ls compose.yaml compose.supabase.yaml Dockerfile start.sh',
              ]}/></TabsContent>
            </Tabs>
            <p>Docker app image Node packages, FFmpeg, Chromium, and Python dependencies install chestundi. Ee setup ki laptop lo npm install avasaram ledu.</p>
            <Accordion type="single" collapsible>
              <AccordionItem value="local-test">
                <AccordionTrigger><span><Terminal/>Optional local test with Docker Desktop</span></AccordionTrigger>
                <AccordionContent>
                  <p>Windows lo Docker Desktop start chesi extracted folder lo Git Bash open cheyyi. Separate test Supabase schema and R2 bucket use cheyyi. <a href="#credentials">Credentials</a> fill chesi local settings ila pettu.</p>
                  <Command label="Git Bash · Create the local .env" lines={['[ -f .env ] || cp .env.example .env','nano .env']}/>
                  <Command label="Local .env · Use these settings" lines={['NODE_ENV=development','PUBLIC_PORT=3002','BETTER_AUTH_URL=http://127.0.0.1:3002','TRUST_PROXY=0','STORAGE_DRIVER=r2']}/>
                  <Command label="Google OAuth · Local redirect URI" lines={['http://127.0.0.1:3002/api/auth/callback/google']}/>
                  <Command label="Git Bash · Start the local app" lines={['bash start.sh']}/>
                  <Ref href="http://127.0.0.1:3002">Open local editor</Ref>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Step>
          <Step id="server" title="Prepare your Hetzner server">
            <p>Hetzner Ubuntu VPS public IPv4 and working SSH key ready ga unchu. <code>VPS_IP</code> ni nee server IPv4 tho replace cheyyi. ZIP unna original folder nundi run cheyyi.</p>
            <Command label="Your laptop · Transfer ZIP and connect" lines={['scp ./captainhub-main.zip root@VPS_IP:/root/','ssh root@VPS_IP']}/>
            <p>Docker already installed unte direct ga version checks run cheyyi. Ubuntu 26.04 fresh VPS kosam distro packages below.</p>
            <Command label="Hetzner SSH · Fresh Ubuntu only" lines={[
              'apt-get update','apt-get install -y docker.io docker-buildx docker-compose-v2 unzip',
              'systemctl enable --now docker',
            ]}/>
            <Command label="Hetzner SSH · Check prerequisites" lines={['docker --version','docker compose version','command -v unzip || (apt-get update && apt-get install -y unzip)']}/>
            <Ref href="https://docs.docker.com/engine/install/ubuntu/">Docker install options for Ubuntu</Ref>
            <p>Fresh install ki ZIP extract cheyyi. Existing <code>/root/captainhub</code> unte <a href="#maintain">Updates</a> section follow avvu.</p>
            <Command label="Hetzner SSH · Extract and prepare the app" lines={[
              'cd /root &&','test ! -e captainhub &&','unzip captainhub-main.zip &&','mv captainhub-main captainhub &&',
              'cd /root/captainhub &&','umask 077 &&','cp .env.example .env &&','chmod 600 .env &&','nano .env',
            ]}/>
          </Step>
          <Step id="credentials" title="Fill the production credentials">
            <Alert><KeyRound/><AlertTitle>Secrets server lo unchu</AlertTitle><AlertDescription>Server <code>/root/captainhub/.env</code> lo values pettu. Passwords, private keys, and tokens ni ZIP, GitHub, or chat ki upload cheyyaku.</AlertDescription></Alert>
            <div className="guide-service-grid">
              <Card><CardHeader><Database/><CardTitle>Supabase PostgreSQL</CardTitle><CardDescription><code>DATABASE_URL</code></CardDescription></CardHeader><CardContent>
                <p>Project → Connect → <strong>Session pooler</strong>, port 5432. Password placeholder replace cheyyi. Special characters unte URL-encode cheyyi. New deployment ki separate schema create cheyyi. Existing app ayithe same schema keep cheyyi.</p>
                <Ref href="https://supabase.com/docs/guides/database/prisma">Supabase Prisma setup</Ref>
              </CardContent></Card>
              <Card><CardHeader><Cloud/><CardTitle>Cloudflare R2</CardTitle><CardDescription><code>R2_ACCOUNT_ID</code> and bucket credentials</CardDescription></CardHeader><CardContent>
                <p>R2 Object Storage lo private bucket create cheyyi. Bucket-specific <strong>Object Read &amp; Write</strong> token create chesi bucket name, Account ID, Access Key ID, Secret Access Key save cheyyi.</p>
                <Ref href="https://developers.cloudflare.com/r2/api/tokens/">R2 API tokens</Ref>
              </CardContent></Card>
              <Card><CardHeader><KeyRound/><CardTitle>Google and OpenAI</CardTitle><CardDescription>Sign-in and caption generation</CardDescription></CardHeader><CardContent>
                <p>Google Auth Platform → Clients → <strong>Web application</strong>. Exact callback below register chesi client ID and secret copy cheyyi. <code>ADMIN_EMAIL</code> lo admin Google email pettu. OpenAI billing enabled project nundi API key create cheyyi.</p>
                <Ref href="https://developers.google.com/identity/protocols/oauth2/web-server">Google OAuth</Ref>{' · '}<Ref href="https://platform.openai.com/api-keys">OpenAI keys</Ref>
              </CardContent></Card>
              <Card><CardHeader><Terminal/><CardTitle>App and queue secrets</CardTitle><CardDescription>Better Auth, RabbitMQ, Redis</CardDescription></CardHeader><CardContent>
                <p><code>openssl rand -hex 32</code> three times run cheyyi. Prathi output ni oka different variable ki pettu. Existing deployment lo already configured values preserve cheyyi.</p>
              </CardContent></Card>
            </div>
            <Command label="Supabase SQL Editor · New schema" lines={['CREATE SCHEMA IF NOT EXISTS captainhub;']}/>
            <p>Session pooler URL ending ki <code>?</code> tho first parameter add cheyyi. Already parameters unte <code>&amp;</code> use cheyyi. Supabase Compose public CA file ni container loki mount chestundi.</p>
            <Command label="DATABASE_URL · TLS and schema parameters" lines={['sslmode=require&sslaccept=strict&sslcert=/run/captainhub/supabase-ca.crt&schema=captainhub']}/>
            <Command label="Google OAuth · Authorized redirect URI" lines={[live+'/api/auth/callback/google']}/>
            <Command label="Production .env · Fill the blank values" lines={env}/>
          </Step>
          <Step id="dns" title="Point your domain to Hetzner">
            <DeploymentMap/>
            <ol className="guide-list">
              <li><strong>Namecheap.</strong> Domain List → Manage → Nameservers → Custom DNS lo Hetzner zone ichina nameservers save cheyyi. Existing domain already Hetzner nameservers use chesthe direct ga next step ki vellu. Nameserver switch mundu existing email and verification records ni kottha zone ki copy cheyyi.</li>
              <li><strong>Hetzner DNS.</strong> Nee zone lo A record add cheyyi. Name <code>@</code>, value <code>VPS_IP</code> place lo server IPv4.</li>
              <li><strong>Hetzner Firewall.</strong> Inbound TCP <code>80</code> and <code>443</code> allow cheyyi. SSH access keep cheyyi. App port <code>3000</code> server lopala Caddy use chestundi.</li>
            </ol>
            <Ref href="https://www.namecheap.com/support/knowledgebase/article.aspx/767/10/how-to-change-dns-for-a-domain/">Namecheap nameservers</Ref>
            <Ref href="https://docs.hetzner.com/networking/dns/getting-started/adding-records/">Hetzner DNS records</Ref>
            <Command label="Hetzner SSH · Check domain resolution" lines={['getent ahostsv4 earningblgs.xyz']}/>
          </Step>
          <Step id="launch" title="Start Docker and configure HTTPS">
            <p><code>start.sh</code> image build chesi Supabase migrations, app, caption and render workers, RabbitMQ and Redis start chestundi. First image build complete ayye varaku wait cheyyi.</p>
            <Command label="Hetzner SSH · Start and check the stack" lines={[
              'cd /root/captainhub','bash start.sh',docker+' ps -a','curl -fsS http://127.0.0.1:3000/api/config',
            ]}/>
            <p>Caddy install chesi existing <code>/etc/caddy/Caddyfile</code> lo domain block add cheyyi. Vere sites unte vaati blocks preserve cheyyi. Example domain change chesthe <code>BETTER_AUTH_URL</code> and Google callback kuda match avvali.</p>
            <Command label="Hetzner SSH · Install Caddy" lines={['apt-get update','apt-get install -y caddy','nano /etc/caddy/Caddyfile']}/>
            <Command label="Caddyfile · Paste the domain block" lines={['earningblgs.xyz {','    reverse_proxy 127.0.0.1:3000','}']}/>
            <Command label="Hetzner SSH · Enable HTTPS and check the public URL" lines={[
              'caddy validate --config /etc/caddy/Caddyfile','systemctl enable --now caddy','systemctl reload caddy',
              'curl -fsS https://earningblgs.xyz/api/config',
            ]}/>
            <Ref href="https://caddyserver.com/docs/automatic-https">Caddy automatic HTTPS</Ref>
          </Step>
          <Step id="verify" title="Verify sign-in, export, and payments">
            <div className="guide-launch-check">
              <figure><img src="/style-demos/reel-1.webp" alt="Vertical sample video for checking MP4 export" width="180" height="320"/></figure>
              <div>
                <h3>Run a short reel through the live app</h3>
                <ol className="guide-list">
                  <li>Google account tho sign in cheyyi. Dashboard lo credit balance confirm cheyyi.</li>
                  <li>Short video upload chesi captions generate cheyyi. Oka effect add chesi <strong>Full style · 720p</strong> export cheyyi.</li>
                  <li>MP4 lo captions, effect, and audio check cheyyi. R2 bucket lo project objects and Projects page lo expiry confirm cheyyi.</li>
                </ol>
                <Button asChild size="sm"><a href={live+'/studio'} target="_blank" rel="noreferrer">Open live editor<ArrowUpRight data-icon="inline-end"/></a></Button>
              </div>
            </div>
            <h3>Razorpay Test Mode</h3>
            <p>Razorpay → Account &amp; Settings → API Keys lo Test Mode key ID and secret teesuko. Webhook lo <strong>payment.captured</strong> select chesi automatic capture enable cheyyi. Separate webhook secret set chesi ade value <code>RAZORPAY_WEBHOOK_SECRET</code> lo pettu.</p>
            <Command label="Razorpay · Webhook URL" lines={[live+'/api/billing/webhook']}/>
            <p>Regular account tho desktop checkout lo simulated Netbanking payment test cheyyi. UPI ID entry kanipisthe <code>success@razorpay</code> use cheyyi. Credits okkasare add ayyayo confirm cheyyi. Real UPI QR kosam Live Mode configure cheyyi. Keys marchaka <code>bash restart.sh</code> run cheyyi.</p>
            <Ref href="https://razorpay.com/docs/payments/dashboard/account-settings/api-keys">Razorpay API keys</Ref>
            <Ref href="https://razorpay.com/docs/webhooks/setup-edit-payments/">Razorpay webhooks</Ref>
          </Step>
          <Step id="maintain" title="Update and troubleshoot">
            <p>Already Git clone use chestunna deployment ki ee commands run cheyyi. ZIP-only install ayithe updated ZIP separate folder lo extract chesi production <code>.env</code> and Compose project name preserve cheyyi.</p>
            <Command label="Hetzner SSH · Deploy code from Git" lines={['cd /root/captainhub','git pull --ff-only','bash start.sh']}/>
            <Accordion type="multiple">
              <AccordionItem value="runtime">
                <AccordionTrigger><span><Server/>Restart or view logs</span></AccordionTrigger>
                <AccordionContent><p>Only <code>.env</code> changes ki image rebuild avasaram ledu. Logs nundi exit avvadaniki Ctrl+C.</p>
                  <Command label="Hetzner SSH · Restart from the existing image" lines={['cd /root/captainhub','bash restart.sh']}/>
                  <Command label="Hetzner SSH · Follow render logs" lines={['cd /root/captainhub','bash logs.sh render']}/>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="exports">
                <AccordionTrigger><span><Terminal/>Animated export shows a worker limit error</span></AccordionTrigger>
                <AccordionContent><p><code>nproc</code> chusi <code>RENDER_FRAME_CONCURRENCY</code> ni available cores ki match cheyyi. 2-vCPU server lo value <code>2</code>. <code>.env</code> save ayyaka render worker recreate cheyyi.</p>
                  <Command label="Hetzner SSH · Recreate just the render worker" lines={['cd /root/captainhub','nproc',docker+' up -d --no-deps render']}/>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="https">
                <AccordionTrigger><span><CircleHelp/>HTTPS or Google redirect error</span></AccordionTrigger>
                <AccordionContent><p>A record and inbound 80/443 check cheyyi. Google authorized redirect URI lo protocol, domain and callback path exact ga match avvali.</p>
                  <Command label="Hetzner SSH · Read Caddy logs" lines={['journalctl -u caddy -n 50 --no-pager']}/>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Step>
        </div>
      </div>
    </main>
    <footer className="guide-footer"><div className="guide-container"><span>CaptainHub deployment guide</span><a href="#top">Back to top ↑</a></div></footer>
  </div>
}

createRoot(document.getElementById('deploy-guide')!).render(<Guide/>)
