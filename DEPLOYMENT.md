# BridgingMinds Deployment Guide

Recommended deployment target: Vercel for the Next.js app, Supabase for Auth/Postgres/Storage.

## 1. Rotate Secrets First

The keys used during local development were pasted into chat. Before production, rotate:

- `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAI_API_KEY`
- `ELEVENLABS_API_KEY`

Keep the Supabase anon key public, but keep the service role key server-only.

## 2. Supabase Production Setup

In Supabase SQL Editor, run:

```text
supabase/run-this-in-sql-editor.sql
```

Important: the `translator-audio` bucket should be private. The app uses signed URLs for replay.

In Supabase Auth settings, add your production URLs after Vercel deploys:

- Site URL: `https://YOUR-APP.vercel.app`
- Redirect URLs:
  - `https://YOUR-APP.vercel.app/*`
  - `http://localhost:3000/*` for local development

## 3. Vercel Environment Variables

Add these in Vercel Project Settings → Environment Variables for Production, Preview, and Development as needed:

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENAI_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM
OPENAI_TTS_MODEL=gpt-4o-mini-tts
OPENAI_TTS_VOICE=coral
NEXT_PUBLIC_APP_URL=https://YOUR-APP.vercel.app
```

Do not upload `.env.local`.

## 4. Deploy Options

### Option A: GitHub + Vercel Dashboard

1. Push this project to a GitHub repository.
2. In Vercel, choose Add New Project.
3. Import the GitHub repository.
4. Framework preset should auto-detect Next.js.
5. Add environment variables.
6. Deploy.

### Option B: Vercel CLI

```bash
npm install -g vercel
vercel login
vercel
vercel --prod
```

## 5. Preflight Checks

Run locally before deploying:

```bash
npm test
npm run build
```

Both should pass.

## 6. After Deploy

1. Update `NEXT_PUBLIC_APP_URL` to the final Vercel URL.
2. Redeploy after environment variable changes.
3. Add the final URL to Supabase Auth redirect settings.
4. Test:
   - Signup/login
   - Translator recording
   - Practice attempt
   - Therapist assigns student by email
   - Student detail dashboard
   - Private audio replay
