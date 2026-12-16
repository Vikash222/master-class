# Zero-Bypass Live Masterclass Portal

A production-ready portal for hosting paid 1-hour live masterclasses with full CMS control, Razorpay checkout + webhook backup, scheduled IST Google Meet time-gating, single-device pass locking, and hardened admin authentication.

## Security Architecture

1. **Zero Meet Link Exposure:** `meet_url` is stored exclusively in Supabase (`workshop_config`) with Row-Level Security (RLS) blocking all anonymous/public queries, or in server `MEET_URL`. `GET /api/workshop-public` never returns `meet_url`.
2. **Cryptographic Payment Verification & Idempotency:**
   - `POST /api/create-order` checks live seat capacity before creating a Razorpay order.
   - `POST /api/verify-payment` verifies `HMAC-SHA256(order_id + "|" + payment_id, RAZORPAY_KEY_SECRET)` using timing-safe comparison, then calls the atomic PostgreSQL RPC `register_paid_attendee`.
   - `attendees.razorpay_payment_id` has a strict `UNIQUE` constraint so replay calls never issue duplicate passes or double-increment `seats_booked`.
   - `POST /api/razorpay-webhook` handles `payment.captured` as a network-drop backup using the same idempotent RPC.
3. **Atomic Seat Locking:** `register_paid_attendee` acquires a `FOR UPDATE` row lock on `workshop_config` before checking `seats_booked < max_seats` and incrementing.
4. **Time-Gated & Single-Device Join Gate (`/api/unlock-meet`):**
   - Verifies `payment_status === 'PAID'` and case-insensitive Gmail match.
   - Enforces the IST `session_start_time`, `early_join_buffer_mins`, and `session_duration_mins` window (unless `force_open_gate` is enabled by the host).
   - Binds `device_hash` on first unlock and rejects any differing `device_fingerprint` until reset by the host.
5. **Hardened Admin Auth (`/api/admin/*`):**
   - Uses `ADMIN_SECRET_PASSWORD` verified with `crypto.timingSafeEqual`.
   - IP rate-limiting in `admin_login_attempts`: blocks for 15 minutes after 5 failed attempts.
   - Issues a signed `HttpOnly; Secure; SameSite=Strict` JWT cookie.
   - All secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `ADMIN_SECRET_PASSWORD`, `ADMIN_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`) remain strictly in `.env` and are never editable from the UI.

## Setup Instructions

### 1. Supabase Database
1. Create a new Supabase project.
2. Open the **SQL Editor** and run the contents of `supabase/schema.sql`.
3. Copy your **Project URL** and **Service Role Key** (Project Settings -> API).

### 2. Razorpay Setup
1. From the Razorpay Dashboard -> **Account & Settings -> API Keys**, generate your `Key ID` and `Key Secret`.
2. Under **Webhooks**, add an endpoint pointing to `https://your-domain.vercel.app/api/razorpay-webhook`, subscribe to `payment.captured`, and copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.

### 3. Environment Variables
Copy `.env.example` to `.env` (for local `vercel dev`) and configure the same variables in your **Vercel Project Settings -> Environment Variables**:
```bash
cp .env.example .env
```

### 4. Local Development & Deployment
```bash
npm install
npx vercel dev
```
To deploy to production:
```bash
npx vercel --prod
```

### 5. Google Meet Anti-Piracy Host Workflow
1. In `/admin`, open **Paid Attendees & Anti-Piracy Manager** and click **Copy Paid Gmail Whitelist**.
2. Paste those Gmail addresses into your Google Calendar event / Meet invite list.
3. In Google Meet **Host Controls**, turn **Quick Access OFF** (Trusted/Invited only) so only whitelisted paid Gmails can enter.
