-- ==============================================================================
-- ZERO-BYPASS MASTERCLASS PORTAL — SUPABASE POSTGRESQL SCHEMA
-- Run this entire script in Supabase SQL Editor.
-- ==============================================================================

-- 1. Workshop Configuration (Singleton row id = 1)
CREATE TABLE IF NOT EXISTS public.workshop_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  title TEXT NOT NULL DEFAULT 'Build a Professional Portfolio Without Coding (For Jobs & Internships)',
  subtitle TEXT NOT NULL DEFAULT 'A focused 90-minute live hands-on masterclass where you will build, customize, and publish a recruiter-ready personal portfolio website without writing a single line of code — only ₹50.',
  host_name TEXT NOT NULL DEFAULT 'Vikash Kumar',
  host_credentials TEXT NOT NULL DEFAULT 'Full-Stack Builder & No-Code Portfolio Mentor',
  host_bio TEXT NOT NULL DEFAULT 'Helping students and aspiring professionals launch clean, high-converting portfolios and land jobs & internships faster.',
  original_price_inr INTEGER NOT NULL DEFAULT 399 CHECK (original_price_inr >= 1),
  price_inr INTEGER NOT NULL DEFAULT 50 CHECK (price_inr >= 1),
  max_seats INTEGER NOT NULL DEFAULT 100 CHECK (max_seats >= 1),
  seats_booked INTEGER NOT NULL DEFAULT 0 CHECK (seats_booked >= 0),
  session_start_time TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '3 days'),
  session_duration_mins INTEGER NOT NULL DEFAULT 90 CHECK (session_duration_mins >= 10),
  early_join_buffer_mins INTEGER NOT NULL DEFAULT 10 CHECK (early_join_buffer_mins >= 0),
  force_open_gate BOOLEAN NOT NULL DEFAULT FALSE,
  registration_open BOOLEAN NOT NULL DEFAULT TRUE,
  meet_url TEXT NOT NULL DEFAULT '',
  entry_rules JSONB NOT NULL DEFAULT '[
    "Join using the exact Gmail ID you registered with.",
    "Google Meet Quick Access is OFF — unrecognized emails will not be admitted.",
    "Each Pass ID is locked to a single browser/device upon first entry.",
    "Gate opens 10 minutes before the scheduled IST start time."
  ]'::jsonb,
  curriculum_modules JSONB NOT NULL DEFAULT '[
    {"time": "00 - 15 min", "title": "Architecture & Threat Modeling", "description": "Eliminating client-side link leaks, replay attacks, and race conditions."},
    {"time": "15 - 35 min", "title": "Live Payment & Atomic Seat Locking", "description": "HMAC-SHA256 verification, Razorpay webhooks, and PostgreSQL row locks."},
    {"time": "35 - 50 min", "title": "Time-Gating & Single-Device Fingerprinting", "description": "Server-side IST window checks and hardware/browser hash binding."},
    {"time": "50 - 90 min", "title": "Live Q&A & Production Checklist", "description": "Deployment hardening, Google Meet waiting room workflow, and open questions."}
  ]'::jsonb,
  hero_badge TEXT NOT NULL DEFAULT 'Live 90-Minute Hands-On Masterclass • Interactive Q&A',
  banner_text TEXT NOT NULL DEFAULT 'Limited-Time Early Bird Offer: ₹399 ₹50 Only • Seats Filling Fast',
  target_audience TEXT NOT NULL DEFAULT 'College Students, Aspiring Full-Stack Engineers & Indie Builders',
  support_contact TEXT NOT NULL DEFAULT 'emails.vikash@gmail.com',
  learning_outcomes JSONB NOT NULL DEFAULT '[
    {"title": "Zero-Bypass Security Patterns", "description": "Keep private meeting links completely hidden from client bundles, DevTools, and localStorage."},
    {"title": "Production Payment Verification", "description": "Implement Razorpay HMAC-SHA256 signature verification, webhook backup, and atomic seat locking."},
    {"title": "Time-Gated Access Control", "description": "Build server-enforced IST countdown windows and single-device pass binding."},
    {"title": "Live Deployment & Scaling", "description": "Ship cleanly on React + Vite + Vercel Serverless Functions + Supabase PostgreSQL."}
  ]'::jsonb,
  bonus_perks JSONB NOT NULL DEFAULT '[
    "Live 90-minute step-by-step code walkthrough",
    "Direct live Q&A with real architecture review",
    "Production security & deployment checklist",
    "Verified Digital Pass with instant Join Gate access"
  ]'::jsonb,
  faqs JSONB NOT NULL DEFAULT '[
    {"q": "How and when will I get the Google Meet link?", "a": "Immediately after payment you receive a unique Pass ID (PASS-2026-XXXX). Open the Join Gate (/join) 10 minutes before the IST start time with your Pass ID and registered Gmail to unlock the live Meet link."},
    {"q": "What if I close the page or lose my Pass ID after paying?", "a": "Open the Join Gate (/join) and use Lost your Pass ID? Recover it with your Razorpay Payment ID along with your registered Gmail."},
    {"q": "Can I switch devices or join from a different Gmail account?", "a": "Each Pass ID locks to your first browser/device to prevent sharing, and Google Meet Quick Access stays OFF so only your registered Gmail is admitted. Contact the host if you switched devices."},
    {"q": "Is this a live interactive session? What about support?", "a": "This is a focused 90-minute live implementation session with interactive Q&A. Seats are capped per batch; reach out to the host support contact prior to the session start for any assistance."}
  ]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed singleton config row
INSERT INTO public.workshop_config (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Safe migrations for existing installations
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS original_price_inr INTEGER NOT NULL DEFAULT 399 CHECK (original_price_inr >= 1);
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS registration_open BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS poster_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS poster_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS poster_link TEXT NOT NULL DEFAULT '';
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS coupons JSONB NOT NULL DEFAULT '[
    {"code": "MASTER10", "discount_inr": 10, "active": true}
  ]'::jsonb;
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS hero_badge TEXT NOT NULL DEFAULT 'Live 90-Minute Hands-On Masterclass • Interactive Q&A';
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS banner_text TEXT NOT NULL DEFAULT 'Limited-Time Early Bird Offer: ₹399 ₹50 Only • Seats Filling Fast';
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS target_audience TEXT NOT NULL DEFAULT 'College Students, Aspiring Full-Stack Engineers & Indie Builders';
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS support_contact TEXT NOT NULL DEFAULT 'emails.vikash@gmail.com';
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS learning_outcomes JSONB NOT NULL DEFAULT '[
    {"title": "Zero-Bypass Security Patterns", "description": "Keep private meeting links completely hidden from client bundles, DevTools, and localStorage."},
    {"title": "Production Payment Verification", "description": "Implement Razorpay HMAC-SHA256 signature verification, webhook backup, and atomic seat locking."},
    {"title": "Time-Gated Access Control", "description": "Build server-enforced IST countdown windows and single-device pass binding."},
    {"title": "Live Deployment & Scaling", "description": "Ship cleanly on React + Vite + Vercel Serverless Functions + Supabase PostgreSQL."}
  ]'::jsonb;
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS bonus_perks JSONB NOT NULL DEFAULT '[
    "Live 90-minute step-by-step code walkthrough",
    "Direct live Q&A with real architecture review",
    "Production security & deployment checklist",
    "Verified Digital Pass with instant Join Gate access"
  ]'::jsonb;
ALTER TABLE public.workshop_config
  ADD COLUMN IF NOT EXISTS faqs JSONB NOT NULL DEFAULT '[
    {"q": "How and when will I get the Google Meet link?", "a": "Immediately after payment you receive a unique Pass ID (PASS-2026-XXXX). Open the Join Gate (/join) 10 minutes before the IST start time with your Pass ID and registered Gmail to unlock the live Meet link."},
    {"q": "What if I close the page or lose my Pass ID after paying?", "a": "Open the Join Gate (/join) and use Lost your Pass ID? Recover it with your Razorpay Payment ID along with your registered Gmail."},
    {"q": "Can I switch devices or join from a different Gmail account?", "a": "Each Pass ID locks to your first browser/device to prevent sharing, and Google Meet Quick Access stays OFF so only your registered Gmail is admitted. Contact the host if you switched devices."},
    {"q": "Is this a live interactive session? What about support?", "a": "This is a focused 90-minute live implementation session with interactive Q&A. Seats are capped per batch; reach out to the host support contact prior to the session start for any assistance."}
  ]'::jsonb;

-- 2. Paid Attendees Table (Strict UNIQUE constraints on payment_id & order_id)
CREATE TABLE IF NOT EXISTS public.attendees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  gmail TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  college_year TEXT NOT NULL,
  razorpay_order_id TEXT NOT NULL UNIQUE,
  razorpay_payment_id TEXT NOT NULL UNIQUE,
  amount_paid_inr INTEGER NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'PAID' CHECK (payment_status IN ('PAID', 'REFUNDED')),
  device_hash TEXT DEFAULT NULL,
  device_bound_at TIMESTAMPTZ DEFAULT NULL,
  confirmation_email_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.attendees
  ADD COLUMN IF NOT EXISTS confirmation_email_sent BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_attendees_pass_id ON public.attendees (UPPER(pass_id));
CREATE INDEX IF NOT EXISTS idx_attendees_gmail ON public.attendees (LOWER(gmail));

-- 3. Waitlist Table (When batch is full)
CREATE TABLE IF NOT EXISTS public.waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  gmail TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  college_year TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Student Feedback Table
CREATE TABLE IF NOT EXISTS public.feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  gmail TEXT DEFAULT '',
  college_year TEXT DEFAULT '',
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Admin Login Rate-Limiting Table (IP-based, 5 attempts -> 15 min block)
CREATE TABLE IF NOT EXISTS public.admin_login_attempts (
  ip_address TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ DEFAULT NULL,
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS): DENY ALL PUBLIC / ANON ACCESS
-- All reads and writes go strictly through serverless APIs using SERVICE_ROLE_KEY.
-- ==============================================================================
ALTER TABLE public.workshop_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_login_attempts ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- ATOMIC & IDEMPOTENT PAYMENT REGISTRATION RPC
-- Guarantees:
--   1. One razorpay_payment_id NEVER creates >1 pass_id (idempotent).
--   2. Row lock (FOR UPDATE) on workshop_config prevents concurrent overbooking.
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.register_paid_attendee(
  p_name TEXT,
  p_gmail TEXT,
  p_whatsapp TEXT,
  p_college_year TEXT,
  p_razorpay_order_id TEXT,
  p_razorpay_payment_id TEXT,
  p_amount_paid_inr INTEGER,
  p_pass_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_existing public.attendees%ROWTYPE;
  v_config public.workshop_config%ROWTYPE;
  v_inserted public.attendees%ROWTYPE;
BEGIN
  -- 1. Idempotency check: if this payment ID was already processed, return existing pass
  SELECT * INTO v_existing
  FROM public.attendees
  WHERE razorpay_payment_id = p_razorpay_payment_id
     OR razorpay_order_id = p_razorpay_order_id;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'status', 'ALREADY_REGISTERED',
      'pass_id', v_existing.pass_id,
      'name', v_existing.name,
      'gmail', v_existing.gmail
    );
  END IF;

  -- 2. Lock workshop_config row for atomic seat capacity check & increment
  SELECT * INTO v_config
  FROM public.workshop_config
  WHERE id = 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'WORKSHOP_CONFIG_MISSING';
  END IF;

  IF v_config.seats_booked >= v_config.max_seats THEN
    RETURN jsonb_build_object(
      'status', 'BATCH_FULL',
      'message', 'All seats are booked.'
    );
  END IF;

  -- 3. Insert paid attendee
  INSERT INTO public.attendees (
    pass_id,
    name,
    gmail,
    whatsapp,
    college_year,
    razorpay_order_id,
    razorpay_payment_id,
    amount_paid_inr,
    payment_status,
    device_hash
  )
  VALUES (
    UPPER(TRIM(p_pass_id)),
    TRIM(p_name),
    LOWER(TRIM(p_gmail)),
    TRIM(p_whatsapp),
    TRIM(p_college_year),
    TRIM(p_razorpay_order_id),
    TRIM(p_razorpay_payment_id),
    p_amount_paid_inr,
    'PAID',
    NULL
  )
  RETURNING * INTO v_inserted;

  -- 4. Atomically increment seats_booked
  UPDATE public.workshop_config
  SET seats_booked = seats_booked + 1,
      updated_at = NOW()
  WHERE id = 1;

  RETURN jsonb_build_object(
    'status', 'CREATED',
    'pass_id', v_inserted.pass_id,
    'name', v_inserted.name,
    'gmail', v_inserted.gmail
  );
END;
$$;

-- ==============================================================================
-- ATOMIC ADMIN LOGIN FAILURE RATE-LIMIT RPC
-- Guarantees concurrent brute-force attempts cannot bypass 5-attempt lockout.
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.record_admin_login_failure(
  p_ip TEXT,
  p_max_attempts INTEGER DEFAULT 5,
  p_lock_minutes INTEGER DEFAULT 15
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_row public.admin_login_attempts%ROWTYPE;
  v_next_fails INTEGER;
  v_locked_until TIMESTAMPTZ;
BEGIN
  INSERT INTO public.admin_login_attempts (ip_address, failed_attempts, locked_until, last_attempt_at)
  VALUES (p_ip, 0, NULL, NOW())
  ON CONFLICT (ip_address) DO NOTHING;

  SELECT * INTO v_row
  FROM public.admin_login_attempts
  WHERE ip_address = p_ip
  FOR UPDATE;

  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > NOW() THEN
    RETURN jsonb_build_object(
      'locked', TRUE,
      'failed_attempts', v_row.failed_attempts,
      'locked_until', v_row.locked_until
    );
  END IF;

  IF v_row.locked_until IS NOT NULL AND v_row.locked_until <= NOW() THEN
    v_next_fails := 1;
  ELSE
    v_next_fails := v_row.failed_attempts + 1;
  END IF;

  IF v_next_fails >= p_max_attempts THEN
    v_locked_until := NOW() + (p_lock_minutes || ' minutes')::INTERVAL;
  ELSE
    v_locked_until := NULL;
  END IF;

  UPDATE public.admin_login_attempts
  SET failed_attempts = v_next_fails,
      locked_until = v_locked_until,
      last_attempt_at = NOW()
  WHERE ip_address = p_ip;

  RETURN jsonb_build_object(
    'locked', v_locked_until IS NOT NULL,
    'failed_attempts', v_next_fails,
    'locked_until', v_locked_until
  );
END;
$$;
