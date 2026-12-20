# AASIM SUPER MARKET

Luxury AI-powered digital supermarket built with React, TypeScript, Vite, Tailwind CSS, Three.js, Express, Gemini API, and Firebase (Cloud Firestore & Authentication).

## Key Features
- **Luxury Editorial Storefront**: Deep emerald, champagne gold, and warm ivory palette with custom branding and full English & Tamil (தமிழ்) language support.
- **Interactive 3D Hero Showcase**: Procedural Three.js studio composition with PBR materials, brushed brass highlights, glass saffron jar, and olive oil carafe.
- **Complete Shopping Flow**: Category, brand, and price filtering, sorting, product variants, wishlist, recently viewed, coupon engine (`AASIM10`, `FRESH15`, `FIRST100`), GST slab calculations, and free delivery above ₹499 (₹29 below ₹499).
- **AI Search & Shopping Concierge**: Server-side Gemini integration for natural-language English & Tamil product search and recipe-based recommendations, plus Web Speech voice search.
- **Firebase Backend & RBAC**: Provisioned Cloud Firestore database with hardened security rules, real-time order placement with atomic item subcollections, customer addresses, reviews, and role-gated Admin Dashboard.
- **Admin Analytics Dashboard**: Live KPI calculations from Firestore orders, Recharts sales analytics, inventory/stock management, one-click catalog seeding, order fulfillment updates, CSV exports, and printable GST invoices.
- **Payment Architecture**: Cash on Delivery active immediately, with server-verified Razorpay order & HMAC verification endpoints ready once gateway keys are configured.
- **Order Email Notifications (Email Only, Test Mode)**: Branded emerald-green and gold Resend HTML email notifications for admin new-order alerts and customer lifecycle updates (Order Confirmation, Packed, Out for Delivery, Delivered) with consent checks, email masking, error tracking, and strict idempotency. SMS and automated voice calls are not used.

## Local Development
```bash
npm install
npm run dev
```

## Environment Variables
Copy `.env.example` to `.env` and populate server-side keys (`GEMINI_API_KEY`, optional `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`). Never commit `.env` files.

## Firebase Security
Review and deploy `firestore.rules` before launching broadly. The admin account bootstrapped in the rules matches the configured store owner email (verified via `email_verified == true`) or entries in `/admins/{uid}`.

## Deployment (Vercel)
This project is configured with `vercel.json`, `.vercelignore`, and Vercel Serverless Functions under `/api/` sharing the same handlers as `server.ts`. Firebase Cloud Functions remain separate under `/functions/` (`firebase.json`).

1. Set server environment variables in **Vercel Project Settings → Environment Variables** (`GEMINI_API_KEY`, `APP_URL`, `ADMIN_EMAIL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and optional `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`).
2. Add your Vercel domain (e.g. `*.vercel.app` and any custom domain) to **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works in production.
3. Deploy with `vercel` or connect your GitHub repository directly to Vercel (`npm run build` outputs to `dist/`).
