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
This project includes `vercel.json` for SPA routing and security headers. Configure environment variables in Vercel Project Settings before deploying. For the Express AI/payment API routes in production, deploy the Node server (`npm run start`) or map `/api/*` endpoints to Vercel Serverless Functions.
