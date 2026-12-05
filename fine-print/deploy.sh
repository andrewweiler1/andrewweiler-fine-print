#!/usr/bin/env bash
# Deploys the Fine Print backend to your Supabase project.
# Prereqs: Supabase CLI installed and `supabase login` done. Run from this folder.
#   ./deploy.sh <PROJECT_REF>
set -euo pipefail
REF="${1:?Usage: ./deploy.sh <PROJECT_REF>}"

supabase link --project-ref "$REF"
supabase db push

# Called by the signed-in app (Supabase checks the user's token)
supabase functions deploy extract --project-ref "$REF"
supabase functions deploy draft --project-ref "$REF"

# Called by Postmark, calendar apps and the scheduler: no Supabase token, each checks its own secret
supabase functions deploy inbound-email --no-verify-jwt --project-ref "$REF"
supabase functions deploy calendar --no-verify-jwt --project-ref "$REF"
supabase functions deploy reminders --no-verify-jwt --project-ref "$REF"

echo
echo "Deployed. If you haven't yet, set secrets:"
echo "  supabase secrets set ANTHROPIC_API_KEY=... INBOUND_SECRET=... INBOUND_DOMAIN=in.yourdomain.com CRON_SECRET=... --project-ref $REF"
echo "Then run supabase/schedule.sql in the SQL editor for daily reminders."
