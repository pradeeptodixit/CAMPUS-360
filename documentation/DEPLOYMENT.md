# CAMPUS360 — Deployment Guide

**Target Stack:** Frontend on **Vercel** · Backend on **Render** · Database on **MongoDB Atlas**

## 1. MongoDB Atlas
1. Create a free-tier M0 cluster in MongoDB Atlas.
2. Add a database user and copy the SRV connection string (`MONGODB_URI`).
3. Configure Network Access (allow Render egress IPs or `0.0.0.0/0` with strong credentials).

## 2. Backend (Render)
This repository includes a ready-to-use `render.yaml` Blueprint.
1. Connect `https://github.com/pradeeptodixit/CAMPUS-360` in Render.
2. Create a Web Service using `rootDir: server`, `buildCommand: npm install --include=dev && npm run build`, `startCommand: npm start`.
   - Omit `PORT` so Render supplies its own runtime port automatically (local dev defaults to `5000`).
   - Set `MONGOMS_DISABLE_POSTINSTALL=1` to skip downloading MongoDB test binaries on Render.
3. Configure required environment variables:
   - `NODE_ENV=production`
   - `USE_IN_MEMORY_DB=false`
   - `MONGODB_URI=<your-atlas-uri>`
   - `JWT_SECRET=<strong-random-64-char-secret>`
   - `JWT_REFRESH_SECRET=<strong-random-64-char-secret>`
   - `CLIENT_URL=https://<your-vercel-domain>.vercel.app`
   - `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app`
   - `BOOTSTRAP_ADMIN_EMAIL=admin@campus360.edu`
   - `BOOTSTRAP_ADMIN_PASSWORD=<strong-password>`
   - `AUTO_SEED_DEMO=false` (MUST stay `false` in production; only enable temporarily in isolated staging/evaluation environments)
   - `ENABLE_DEMO_LOGIN_HELPER=false` (never enable on production with real user data)
4. Verify `GET https://<your-render-api>.onrender.com/api/v1/health` returns `"database": "connected"`.

## 3. Frontend (Vercel)
1. Import the repository into Vercel with Root Directory set to `client`.
2. `client/vercel.json` is preconfigured with SPA rewrites and security headers.
3. Set environment variables:
   - `VITE_API_URL=https://<your-render-api>.onrender.com/api/v1`
   - `VITE_SOCKET_URL=https://<your-render-api>.onrender.com`
4. Deploy and test login, academics, events, certificate verification (`/verify`), and Socket.IO connectivity.

## 4. Post-Deployment Verification
After deploying both services, update the **Live Deployment URL** table in `README.md` with your real Vercel URL (do NOT add it to the public website UI).
