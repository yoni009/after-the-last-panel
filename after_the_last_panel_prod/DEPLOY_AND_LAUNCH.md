# AFTER THE LAST PANEL — Launch & Monetization Guide

## 1. Local Build & Test
```bash
npm install
npm run dev       # Local dev server
npm run build     # Outputs production bundle to dist/
```

## 2. Fastest Ways to Deploy Today (Free Act I)
- **Vercel / Netlify / Cloudflare Pages:**
  1. Push this folder to GitHub or run `npx vercel --prod`.
  2. Set any optional `.env` variables in the hosting dashboard.
- **itch.io (Browser Game):**
  1. Run `npm run build`.
  2. Zip the contents of `dist/` (making sure `index.html` is at the root of the zip).
  3. Create a new project on itch.io → Kind of project: **HTML** → Upload the zip → Check **"This file will be played in the browser"**.
  4. Enable **Pay What You Want** or a **Tip Jar** right away.

## 3. Enabling Cloud Saves & Real-Money Unlocks
1. Create a free Supabase project and run `supabase/schema.sql` in the SQL Editor.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env`.
3. Create Stripe Payment Links or Lemon Squeezy products for **Act II Pass** and **Supporter Pack**, and set `VITE_CHECKOUT_ACT2_URL` / `VITE_CHECKOUT_SUPPORTER_URL`.
4. Verify completed payments server-side via webhook before inserting into `player_entitlements`.
5. Set `VITE_WAITLIST_ENDPOINT` (e.g., Formspree, Buttondown, or a Supabase Edge Function) to collect Act II launch emails from players who finish Act I.
