# TranscriberAI

YouTube video analyzer — extracts transcripts, identifies speakers, generates AI summaries and sentiment analysis.

## Stack
- **Frontend:** React 18, Vite, Tailwind CSS, React Router v6
- **Backend:** Supabase (auth + database + realtime)
- **Worker:** Python on Railway (yt-dlp + Azure Speech + Azure OpenAI)

## Setup

1. Copy `.env.example` to `.env` and fill in your Supabase keys
2. Run the SQL migrations in `supabase/migrations/` against your Supabase project
3. `npm install && npm run dev`

## Env vars needed
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
