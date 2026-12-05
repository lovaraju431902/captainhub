# CaptainHub credits and launch economics

Prices are one-time INR top-ups. New accounts start with ten credits. Editing, template browsing, and SRT downloads are free. Jobs round source duration up to whole minutes. A combined transcription and translation consumes three credits per minute. A standalone AI reference-image analysis costs one credit.

| Pack | Checkout price | Credits | Contribution at full redemption | Contribution margin on net sales |
|---|---:|---:|---:|---:|
| Starter | ₹149 | 40 | ₹76 | 60% |
| Creator | ₹399 | 125 | ₹183 | 54% |
| Studio | ₹899 | 320 | ₹371 | 49% |

These are modeled contributions before fixed overhead, acquisition cost, and income tax. They are estimates, with no expected credit breakage. The formula is checkout price ÷ 1.18 − 2.36% payment fee − 2% refund and dispute reserve − ₹1.10 × credits. The 18% assumptions for customer tax and tax on gateway fees are planning inputs. Confirm your own tax and invoicing treatment before enabling live checkout. Effective checkout pricing comes from `shared/billing.mjs`.

## Usage estimates

| Cost | Planning input and sensitivity |
|---|---|
| Transcription | GPT-Transcribe at $0.0045/min, or ₹0.45/min at a budgeting exchange rate of ₹100/USD. Budget ₹0.90/min with a 2× allowance for repeat upstream calls. CPU audio extraction and alignment also consume worker capacity. |
| Translation and vision | Model at the token rates of the actual configured model. At illustrative $0.40/M input and $1.60/M output, 1,000 input and 500 output tokens cost ₹0.12. A high-detail reference using 3,000 input and 1,200 output tokens would cost ₹0.31 at those rates. Allow ₹0.60 per reference, including variance and retries. Translation can grow with cue count and script. |
| Export and foreground | Start with ₹0.50 per active worker-minute. At 2/4/7 worker-minutes per media minute, 720p/1080p/2K cost ₹1.00/₹2.00/₹3.50 before storage and retries. Budget foreground at ₹0.40 per media minute. Measure the slow tail on multi-layer, behind-person, and thumbnail exports with your own hardware. |
| Storage and requests | R2 Standard is modeled at ₹1.50 per GB-month. Source plus exports totaling 0.25 GB cost ₹0.375 per retained month. At 200 Class A and 2,000 Class B operations per project, add ₹0.162 before free allowances. R2 direct egress is free. Origin, worker, CDN, and inter-region network charges can still apply. |
| Billing and abuse | Gateway fees use the domestic published baseline, plus the modeled fee tax. The reserve covers some refunds and disputes. Reconcile actual fees, failed paid attempts, free credits, fraud and support per cohort. |
| Direct cost ceiling | ₹1.10 per redeemed credit is a launch budget, covering the above plus retries and workload mix. With slower renders or longer retention, recalculate using observed cost by operation. |

Monthly overhead example is ₹1,200 API/web host, ₹1,500 Postgres and backups, ₹1,000 RabbitMQ/Redis baseline, ₹600 logs and alerts, ₹200 domain/admin, ₹3,500 maintenance and support time, and ₹500 accounting and incident reserve. Total ₹8,500 before paid acquisition. With 100 trial accounts fully using ten credits, budget ₹1,100 more. At ₹183 contribution per Creator pack, break-even is about 53 Creator-equivalent sales per month in that scenario. Idle render capacity should be added to fixed costs if billed separately. Founder labor, paid acquisition, vendor taxes, legal/compliance and extra support must be updated to actuals.

Projects and exports are retained by the current app. Price based on measured retained GB-months and open credit liability. Before scaling, set a retention policy and monitor gross margin against usage, especially for trial accounts and old exports. Fully redeemed Studio breaks even on direct costs near ₹2.26 per credit before monthly overhead. Track provider costs, active worker seconds, storage age, failed jobs, dispute rate, and redeemed credit mix before considering any price reduction.

## Configuration

1. Run `npm run db:setup` for SQLite or generate and deploy the PostgreSQL schema with `npm run db:generate:postgres` and `npm run db:deploy:postgres`.
2. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Register the exact callback `<BETTER_AUTH_URL>/api/auth/callback/google` in Google OAuth. Use the same origin and host consistently for login.
3. Set Razorpay test keys in `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Set the webhook secret independently as `RAZORPAY_WEBHOOK_SECRET`. Enable automatic capture and register the public HTTPS `/api/billing/webhook` endpoint for `payment.captured`.
4. Buy a test pack and confirm balance increases exactly once through both checkout verification and the webhook. Review your actual settlement charges and configure merchant invoicing before switching to live keys.
5. Failed jobs and cancelled exports restore reserved credits. Razorpay cash refunds and disputes are handled by the merchant with manual credit reconciliation. The app does not issue tax invoices or automate cash refunds.

Sources [OpenAI pricing](https://developers.openai.com/api/docs/pricing), [GPT-Transcribe](https://developers.openai.com/api/docs/models/gpt-transcribe), [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/), [Razorpay fees](https://razorpay.com/pricing/), [Razorpay Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps), and [Better Auth Google setup](https://better-auth.com/docs/authentication/google).
