# KiranaMitra — Setup Guide (Phase 1)

## 1. Local Development Setup

```bash
npm install
cp .env.example .env.local
```

Fill in the Supabase values in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only — never prefix with `NEXT_PUBLIC_`)

## 2. Database Setup (Supabase)

1. Create a new project on [Supabase](https://supabase.com).
2. Run the SQL migrations in order in the Supabase SQL Editor (or via Supabase CLI `supabase db push`):
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_and_helpers.sql`
   3. `supabase/migrations/0003_atomic_rpcs.sql`
   4. `supabase/migrations/0004_rate_limits_and_storage.sql`
3. In **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` (and your Vercel domain later) to Redirect URLs.
4. For testing locally without waiting on email confirmation, you can temporarily disable "Confirm email" under **Authentication → Providers → Email**.

## 3. Run the App & Tests

```bash
npm run dev        # http://localhost:3000
npm run typecheck  # TypeScript strict check
npm test           # Vitest unit & migration security checks
npm run build      # Production build verification
```

## 4. Using Barcode Scanners (Phase 1)

- **USB / Bluetooth HID Scanner:** Plug/pair in keyboard mode (with Enter suffix). On the **Products** or **Stock In** screen, simply scan any barcode — the app detects the rapid keystroke burst automatically.
- **Phone Camera:** Tap the **Scan** / **Camera Scan** button (requires HTTPS on mobile browsers or `localhost` on desktop). The camera library is lazy-loaded only when opened.

## 5. Adding a New Language

1. Copy `src/lib/i18n/messages/en.json` to `src/lib/i18n/messages/<code.json>` (e.g. `hi.json`).
2. Translate the values while keeping all keys and `{placeholders}` intact.
3. Register the locale in `LOCALES` and `dictionaries` inside `src/lib/i18n/index.ts`.
4. Extend the `preferred_locale` / `default_locale` check constraints in a new migration.

