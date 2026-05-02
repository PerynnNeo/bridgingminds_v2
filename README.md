# BridgingMinds

Production-oriented Next.js application for an AI-powered communication assistant and therapist progress dashboard.

## Setup

1. Copy `.env.local.example` to `.env.local` and fill in Supabase, OpenAI, and ElevenLabs keys.
2. In Supabase SQL editor, run `supabase/schema.sql`.
3. Start the app:

```bash
npm run dev
```

## Core features

- Supabase Auth login/signup with user and therapist roles.
- Profile/home dashboard with translator counts, fluency trend, filler words, practice accuracy, streak, improved words, and session history.
- Real translator route using audio recording, OpenAI Whisper transcription, GPT clarification, TTS speech synthesis, private Supabase Storage audio replay through signed URLs, usage logs, and feedback.
- Word practice with real audio transcription, scoring, AI suggestions, practice sessions, and attempts.
- Therapist dashboard for assigned patient progress.

## Database

The schema includes RLS-enabled tables for profiles, translator sessions, feedback, word lists, practice sessions, practice attempts, usage logs, and private storage for generated translator audio.

## Deployment security

- Rotate any API keys that have been pasted into chat or committed locally before production.
- Store secrets only in deployment environment variables, never in source control.
- Keep `SUPABASE_SERVICE_ROLE_KEY` server-only.
- Generated audio is stored in a private Supabase bucket and replayed with short-lived signed URLs.
- Review Supabase Auth email limits and production rate limits before launch.
