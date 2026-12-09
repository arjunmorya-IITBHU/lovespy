# Lovespy — Personalized Gifting Platform

Lovespy is a premium gifting store for Gen-Z: curated gifts, ready-made hampers, a **Build Your Own Hamper** flow, and custom surprise pages. Customers can add letters, photos and voice notes.

---

## Tech stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion
- **Database**: MongoDB (Mongoose). Uploaded photos, audio and video are stored in MongoDB GridFS.
- **Login**: customers sign in with a mobile number and a one-time code (Twilio SMS); admins use a username and password
- **Payments**: Razorpay (signature verified on the server, plus a webhook)
- **Shipping**: Shiprocket

---

## Run it locally

Requirements: Node.js 18.18+ and a MongoDB database (a free MongoDB Atlas cluster works).

```bash
npm install
cp .env.example .env.local      # then fill in the values (see below)
npm run generate-secret         # paste the output into JWT_SECRET
npm run hash-password -- "your-long-admin-password"   # paste into ADMIN_PASSWORD_HASH
npm run dev
```

Open http://localhost:3000. The admin panel is at http://localhost:3000/admin.

In development, without Twilio or Razorpay keys:
- login codes are printed in the terminal where `npm run dev` is running
- checkout shows a **payment simulator** instead of Razorpay

In production both are switched off. Real SMS and real Razorpay keys are required there.

---

## Environment variables

See `.env.example` for the full list with comments. Required for production:

| Variable | What it is |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | random string, at least 32 characters (`npm run generate-secret`) |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` | admin login (`npm run hash-password -- "..."`) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay API keys |
| `RAZORPAY_WEBHOOK_SECRET` | from Razorpay → Webhooks |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | SMS for login codes |

Recommended: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (photo/video storage — without them, uploads go into MongoDB and fill the free 512 MB quickly).

Optional: `SMTP_*` (email codes) and `SHIPROCKET_WEBHOOK_TOKEN`.

> In a `.env.local` file, write each `$` in the password hash as `\$` (the script prints it that way). In the Vercel dashboard, paste the hash without the backslashes.

---

## Going live checklist

1. **Rotate old secrets.** Earlier versions of this repo contained an admin password, a phone number and a MongoDB username. Change the MongoDB user's password, and change any account that used the same password.
2. Create a MongoDB Atlas database user with a strong password, and set `MONGODB_URI`.
3. Set `JWT_SECRET`, `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH`.
4. Add your Razorpay **live** keys. In Razorpay → Settings → Webhooks, add `https://<your-domain>/api/orders/payment/webhook` with the events `payment.captured`, `order.paid` and `payment.failed`, and copy its secret to `RAZORPAY_WEBHOOK_SECRET`.
5. Add Twilio credentials so customers can log in. Indian SMS also needs DLT registration with your telecom provider.
6. (Optional) Shiprocket: enter your email and password in Admin → Settings. For live status updates, add the webhook `https://<your-domain>/api/shiprocket/webhook` with token `SHIPROCKET_WEBHOOK_TOKEN`.
7. Deploy (for example to Vercel), log in at `/admin`, and check your products, prices, coupons and delivery charges.

---

## How data and security work

- **Catalog and site content** (products, banners, themes) are stored in MongoDB. Every visitor can read them; only a logged-in admin can change them.
- **Orders, customers, coupons and settings** never reach a visitor's browser. Admins get them through admin-only APIs, and changes are limited to safe fields such as order status and tracking. Prices and payment data can't be edited.
- **Prices are calculated on the server.** The server re-prices the cart from the database and creates the Razorpay order for that exact amount. An order is confirmed only after the Razorpay signature checks out (or the signed webhook arrives).
- **Login sessions** use signed, HttpOnly cookies. No tokens are kept in localStorage.
- **Login codes** are hashed, expire after 5 minutes, allow 5 attempts, and are rate limited.
- **Admin login** checks a bcrypt-hashed password and is limited to 5 attempts per 15 minutes.
- **Uploads**: files are checked by their actual content (images, audio and short videos only, max 4 MB) and served with safe headers.
- **Security headers**: Content-Security-Policy, HSTS, X-Frame-Options and nosniff (see `next.config.mjs`).
- Guests can look up an order by its number on the Track Order page. They see only its status, not the address or phone number.

---

## Folder structure

```
src/
├── app/                 # Pages (App Router) and API routes in app/api
├── components/          # Navbar, Footer, LoginModal, AvatarWidget, DbSyncProvider
├── context/             # AuthContext (login session), CartContext
├── lib/
│   ├── db.ts            # Browser data layer + seed catalog
│   ├── dbServer.ts      # MongoDB connection + store settings
│   ├── server/          # Server-only: sessions, pricing, orders, rate limits, OTP
│   ├── storeKeys.ts     # Which data is public vs admin-only
│   ├── upload.ts        # Browser upload helper
│   └── shiprocket.ts    # Shiprocket API helpers
└── models/              # Mongoose models
```
