# The Victors Studio — Booking & Manual Payment Verification App

A lean, production-ready full-stack web application for **The Victors Studio** (2nd Floor, Alco Building, Quezon Ave. Extension, Pala-o, Iligan City 9200).

Built with **Next.js App Router**, **Tailwind CSS**, **OpenNext for Cloudflare Workers**, and **Turso / libSQL** (runs locally with zero setup via `file:data/victors-studio.db`, and deploys to **Cloudflare Workers + Turso** at ₱0/month with commercial use allowed and a Manila edge PoP).

## Quick Start (Local)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

On first request, the SQLite database is automatically created and seeded with sample bookings (`TVS-26-1042`, `TVS-26-1048`, `TVS-26-1051`) and a blocked studio class slot (`DanzKids & DanzTeens Studio Class`).

## Pages & Demo Credentials

- **Public Landing, Curated Hero, Calendar & Booking Engine:** `/`
- **My Bookings (Status Tracker & Receipt Upload):** `/track` (try sample IDs `TVS-26-1048` or `TVS-26-1042`)
- **Admin Portal (Queue, Schedule Calendar, QR Manager, Curated Photos & Recurring Blocker):** `/admin`
  - Default passcode in `.env.local`: `victors2026`

## Deploy Live on Cloudflare Workers + Turso (₱0/month, Commercial Use OK)

All bookings, blocked slots, uploaded GCash/BDO QR codes, curated hero photo swaps, and client payment screenshots are persisted in **Turso** (5 GB free, never pauses), while static studio photos & logo are served globally from Cloudflare's edge network.

1. **Create a free Turso database** at [turso.tech](https://turso.tech):
   - Create a database (e.g., `the-victors-studio`, pick **Singapore** or **Tokyo** region).
   - Copy your **Database URL** (`libsql://...`) and create an **Auth Token**.
2. **Push this project to GitHub.**
3. **Connect GitHub in Cloudflare Workers** at [dash.cloudflare.com](https://dash.cloudflare.com):
   - Go to **Workers & Pages → Create → Workers → Import a repository** and select your GitHub repo.
   - Set **Build command** to `npm run cf:build` and **Deploy command** to `npx wrangler deploy`.
   - Under **Settings → Variables and Secrets**, add these 4 secrets:
     - `TURSO_DATABASE_URL` = your `libsql://...` URL
     - `TURSO_AUTH_TOKEN` = your Turso token
     - `ADMIN_PASSCODE` = your chosen studio admin passcode
     - `ADMIN_SESSION_SECRET` = a long random string
   - Deploy! Cloudflare will give you a live `https://the-victors-studio.<your-subdomain>.workers.dev` URL (and you can attach a custom domain for free anytime).

### Optional: Deploy Directly From Your Terminal

```bash
npx wrangler login
npx wrangler secret put TURSO_DATABASE_URL
npx wrangler secret put TURSO_AUTH_TOKEN
npx wrangler secret put ADMIN_PASSCODE
npx wrangler secret put ADMIN_SESSION_SECRET
npm run cf:deploy
```
