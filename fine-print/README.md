# Fine Print

Never miss what you agreed to. Fine Print reads the emails people forward to it and keeps track of:

- **Money & admin**: free trials, renewals, bills, refund windows, warranties, recalls, settlements, expiring benefits
- **Travel**: lodging deposits and balances (and the last day to cancel), rental returns, flights, reservations
- **Family**: practices, games, tournaments, school forms and fees, snack duty, appointments
- **Work**: due dates, things you promised to send, follow-ups

Everything lands on a to-do list, in a private calendar feed the user subscribes to once (Apple, Google or Outlook), and in a 7am reminder.

## What's in this folder

```
app/                    Expo (React Native) app for iPhone, Android and web. Expo SDK 58.
  app/(tabs)/index.tsx    To do: this week's count, money owed, area filters, item cards
  app/(tabs)/add.tsx      Paste any email → Claude finds items → user approves; or add by hand
  app/(tabs)/ledger.tsx   Everything, including done and dismissed
  app/(tabs)/settings.tsx Forwarding address + setup guides, calendar subscribe, notifications
  components/             ItemCard (calendar links, drafts), Login (email code), UI pieces
  lib/                    Supabase client, data hooks, model, calendar links, push, samples
supabase/
  migrations/             Tables, row-level security, token rotation
  functions/
    inbound-email/        Webhook: forwarded email → Claude → items → push notification
    extract/              Paste-to-add (app → Claude → items for review)
    draft/                Writes the cancellation / claim / follow-up email for an item
    calendar/             Private .ics feed per user
    reminders/            7am push digest (hourly cron, per user time zone)
    _shared/              Claude call + extraction prompt, categories, Supabase, push
  schedule.sql            Turns on the hourly reminders job
deploy.sh               One-command backend deploy
```

## How email gets in (and why this way)

Each user gets an address like `3f9a1c07e2@in.yourdomain.com`. They forward emails to it, or set a Gmail filter / Outlook rule / iCloud rule to forward the kinds of mail they care about (setup guides are in the app). This works with every provider, including iCloud and Yahoo, and avoids Google's restricted-scope security assessment for reading Gmail directly. Direct Gmail and Outlook sign-in is a later step (see "Next steps").

The email body is never stored: it's sent to Claude, turned into items, and discarded. Only the subject, sender and item count are logged.

## Setup (about an hour)

You need: a domain you control, and free accounts at Supabase, Postmark, Anthropic (API) and Expo.

### 1. Backend (Supabase)
1. Create a project at supabase.com. Note the project ref, URL and anon key (Project Settings → API).
2. Install the Supabase CLI and run `supabase login`.
3. In this folder: `supabase init` (accept defaults), then `./deploy.sh <PROJECT_REF>`.
4. Set secrets (make up long random strings for the two secrets):
   ```
   supabase secrets set \
     ANTHROPIC_API_KEY=sk-ant-... \
     INBOUND_DOMAIN=in.yourdomain.com \
     INBOUND_SECRET=<random> \
     CRON_SECRET=<random> \
     --project-ref <PROJECT_REF>
   ```
   Optional: `CLAUDE_MODEL` (default `claude-sonnet-5-5`; `claude-haiku-5-5` is cheaper), `EXPO_ACCESS_TOKEN` (if you turn on enhanced push security in Expo).
5. Open the SQL editor, paste `supabase/schedule.sql`, fill in the project ref and `CRON_SECRET`, run it.
6. Authentication → Email: make sure the email template sends the **code** (`{{ .Token }}`), since the app signs in with a 6-digit code.

### 2. Inbound email (Postmark)
1. Create a Postmark server. Under the inbound stream, set the inbound domain to `in.yourdomain.com`.
2. At your DNS host, add an MX record: `in.yourdomain.com` → `inbound.postmarkapp.com`, priority 10.
3. Set the inbound webhook URL to
   `https://<PROJECT_REF>.supabase.co/functions/v1/inbound-email?key=<INBOUND_SECRET>`
4. Test: sign up in the app, copy your address from Setup, forward it an order confirmation. It should appear on To do within a minute.

### 3. The app
```
cd app
cp .env.example .env     # fill in the Supabase URL, anon key and inbound domain
npm install
npx expo start
```
Scan the QR code with Expo Go on your phone to try it. Push notifications need a development build (Expo Go can't receive them):
```
npm install -g eas-cli
eas login
eas build:configure
eas build --profile development --platform ios     # or android
```

### 4. TestFlight and Google Play testing
```
eas build --profile production --platform ios
eas submit --platform ios          # uploads to App Store Connect → add testers in TestFlight
eas build --profile production --platform android
eas submit --platform android      # Google Play internal testing track
```
Needs an Apple Developer account ($99/yr) and a Google Play developer account ($25 once). Before submitting, change `ios.bundleIdentifier` and `android.package` in `app/app.json` if `app.fineprint.mobile` isn't yours, and add an app icon: put a 1024×1024 `icon.png` in `app/assets/images/` and set `"icon": "./assets/images/icon.png"` in `app/app.json` (until then Expo uses its default icon).

## Running costs, roughly
Supabase and Postmark have free tiers that cover a beta. Claude is the main cost: each forwarded email is one call; with Sonnet that's on the order of a cent or two per email, less with Haiku. Check current pricing for each service before you launch.

## Before real users
- Privacy policy and terms (you are handling people's email). State plainly: bodies aren't stored, data isn't sold.
- Delete-my-account flow (deleting the auth user cascades to all their data).
- Optional: only accept forwards from email addresses the user has verified, to stop strangers adding junk to someone's list.
- Rate-limit `inbound-email` per user so one runaway forwarding rule can't run up the Claude bill.
- Monitor the `inbound_emails` table for `failed` rows.

## Next steps
1. **Direct Gmail and Outlook sign-in** for users who won't set up forwarding. Microsoft Graph (`Mail.Read`) is the easier one. Gmail's `gmail.readonly` is a restricted scope: fine for up to 100 test users unverified, then needs Google verification and an annual third-party security assessment.
2. **Share a family list**: two parents on one household list (add a `households` table and swap the row-level security rule to household membership).
3. **Smarter repeats**: when a team sends a schedule change, update the existing event instead of adding a new one.
4. **Recovered-money tracking** and settlement/recall matching against public databases.

## Checking your work
```
cd app && npm run typecheck                         # app types
deno check supabase/functions/*/index.ts            # server function types
```
