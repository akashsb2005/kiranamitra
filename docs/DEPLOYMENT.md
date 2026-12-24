# Production Deployment Guide — KiranaMitra SaaS PWA

This app is built for **live HTTPS production deployment** on Vercel + Supabase + Razorpay + cloud MQTT. `localhost:3000` is only for local development.

## 1. Supabase (Database, Auth, Realtime, Storage)
1. Create a production project at [supabase.com](https://supabase.com) (choose **ap-south-1 Mumbai** for lowest Indian latency).
2. Apply all migrations **in order** in the SQL Editor (or via `supabase db push`):
   - `0001_initial_schema.sql`
   - `0002_rls_and_helpers.sql`
   - `0003_atomic_rpcs.sql`
   - `0004_rate_limits_and_storage.sql`
   - `0005_billing_udhaar_rpcs.sql`
   - `0006_orders_payments_rpcs.sql`
   - `0007_iot_rpcs.sql`
3. In **Authentication → URL Configuration**, set:
   - Site URL: `https://your-domain.in`
   - Redirect URLs: `https://your-domain.in/auth/callback`
4. Promote your own operator account to Platform Admin via SQL:
   ```sql
   update profiles set is_platform_admin = true where id = 'YOUR_AUTH_USER_UUID';
   ```

## 2. Razorpay Subscriptions (₹299/month)
1. In Razorpay Dashboard → **Subscriptions → Plans**, create a monthly plan for **₹299** (`29900` paise, period: monthly, interval: 1). Copy the `plan_...` ID.
2. Under **Settings → Webhooks**, add:
   - URL: `https://your-domain.in/api/payments/razorpay/webhook`
   - Secret: strong random string (set as `RAZORPAY_WEBHOOK_SECRET`)
   - Events: `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.paused`, `subscription.resumed`, `subscription.cancelled`, `subscription.completed`, `payment.failed`.

## 3. Deploy to Vercel
1. Push this repo to GitHub/GitLab.
2. Import into [vercel.com](https://vercel.com) (framework: Next.js).
3. Add **all** environment variables from `.env.example` in Vercel → Project Settings → Environment Variables:
   - `NEXT_PUBLIC_APP_URL` = `https://your-domain.in`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID_MONTHLY`, `RAZORPAY_WEBHOOK_SECRET`
   - `IOT_INGEST_HMAC_SECRET`, `CRON_SECRET`
   - Optional: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
4. Deploy! `vercel.json` automatically enables the daily maintenance cron (`/api/cron/maintenance` at 03:00 UTC) for IoT reading cleanup and expiring-soon alerts.

## 4. IoT MQTT Broker
Follow [iot/SETUP.md](../iot/SETUP.md) and [iot/WIRING.md](../iot/WIRING.md) to connect HiveMQ Cloud / EMQX Serverless and test with `iot/simulator/simulate.mjs`.

## 5. Verification Checklist After Deploy
- [ ] Open `https://your-domain.in` on an Android phone → "Install app" prompt works (PWA).
- [ ] Switch EN ↔ ಕನ್ನಡ and reload → language persists.
- [ ] Sign up, onboard a test shop → 14-day trial badge visible.
- [ ] Upload a product photo + test phone camera barcode scanning (works over HTTPS).
- [ ] Record a counter bill offline (airplane mode) → reconnect → tap Sync → bill appears once.
- [ ] Print `/settings/qr` → scan from another phone → place UPI & Cash test orders → live chime fires on `/orders`.
- [ ] Confirm payment manually — verify opening `upi://pay` never auto-marks paid.
- [ ] Run `iot/simulator/simulate.mjs` → watch live bin weight update and alert trigger on `/iot`.

