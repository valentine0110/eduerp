# SchoolERP AI assistant setup

This is an initial, read-only AI assistant for the existing single-school Supabase deployment. It supports Gemini, Claude, and DeepSeek through a server-side Edge Function. It is deliberately restricted to active administrator accounts and sends only aggregate student counts, attendance-status counts, and subject-level recorded-mark summaries to the provider. It does not create students, modify attendance or marks, send notices, or answer individual parent/student record queries.

## 1. Configure frontend environment

Copy `.env.example` to `.env.local` and confirm the Supabase project URL and public anon key are correct for your project. These are public browser credentials; never put the service-role key or AI provider keys in `VITE_*` variables or source control.

## 2. Apply SQL migrations

Use the [school installation guide](supabase-ready/README.md). The current installer includes the AI tables, access restrictions and quota function.

## 3. Configure Edge Function secrets

The hosted runtime supplies the project URL, service-role key and anon key. For local development set `AI_ALLOWED_ORIGIN=http://localhost:5173`. Deploy the function with

```sh
supabase functions deploy school-ai
```

Set secrets in the Supabase project (do not commit these values):

```sh
# Generate a fresh encryption key and store the resulting base64 string as a secret:
openssl rand -base64 32

supabase secrets set AI_CONFIG_ENCRYPTION_KEY='PASTE_GENERATED_BASE64_KEY_HERE'
# Required for all environments: set the exact deployed origin. Include scheme, no trailing slash.
supabase secrets set AI_ALLOWED_ORIGIN='https://your-school-erp.example'
```

`SUPABASE_URL` is normally provided automatically to Supabase Edge Functions. If your deployment does not provide it, configure it as a server-side secret. Keep a secure backup of `AI_CONFIG_ENCRYPTION_KEY`: losing it makes saved provider keys undecryptable. Rotating it requires re-encrypting stored keys first.

## 4. Configure provider

Sign in as an active administrator, open **AI Assistant** in the sidebar, select Gemini, Claude or DeepSeek, enter a model ID available to your provider account, paste its API key, and save. The API key is encrypted using AES-GCM in the Edge Function before it reaches the database. The database tables deny direct access to `anon` and `authenticated` roles. Only the server-side function uses the service-role key.

The app's UI reports that configuration is saved; it does not claim a live provider health check until a chat request succeeds. Provider model IDs change over time, so use the exact model ID currently enabled for your API account.

## Security and limitations

- AI routes are administrator-only in both the UI and the Edge Function. The function independently validates the Supabase access token and active admin profile.
- Request body and message length are bounded. A per-user hourly request limit is applied from the usage table.
- API keys, prompts, and responses are not written to the usage audit table. Usage events record only action, provider, status, user and timestamp.
- The model has no database tools and cannot execute SQL or change records. Its system instructions explicitly prohibit claiming write actions.
- The function computes aggregates on the server and does not send names, contact details, government IDs, medical notes, raw individual marks, or individual attendance rows. Attendance and result summaries are capped at 5,000 rows per request; ask an engineer to add indexed aggregate RPCs before using this for larger schools.
- The assistant only receives the selected aggregates and your question. Do not paste real student personal information into prompts.
- This is not production-certified. Test role denial, RLS, provider error handling, rate limits, secret rotation, CORS and data accuracy in staging before handling real student data.
