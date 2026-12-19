export const DEFAULT_CMS_EXTRAS = {
  original_price_inr: 399,
  registration_open: true,
  poster_enabled: false,
  poster_url: '',
  poster_link: '',
  coupons: [{ code: 'MASTER10', discount_inr: 10, active: true }],
  hero_badge: 'Live 90-Minute Hands-On Masterclass • Interactive Q&A',
  banner_text: 'Limited-Time Early Bird Offer: ₹399 ₹50 Only • Seats Filling Fast',
  target_audience: 'College Students, Aspiring Full-Stack Engineers & Indie Builders',
  support_contact: 'emails.vikash@gmail.com',
  learning_outcomes: [
    {
      title: 'Zero-Bypass Security Patterns',
      description:
        'Keep private meeting links completely hidden from client bundles, DevTools, and localStorage.'
    },
    {
      title: 'Production Payment Verification',
      description:
        'Implement Razorpay HMAC-SHA256 signature verification, webhook backup, and atomic seat locking.'
    },
    {
      title: 'Time-Gated Access Control',
      description:
        'Build server-enforced IST countdown windows and single-device pass binding.'
    },
    {
      title: 'Live Deployment & Scaling',
      description:
        'Ship cleanly on React + Vite + Vercel Serverless Functions + Supabase PostgreSQL.'
    }
  ],
  bonus_perks: [
    'Live 90-minute step-by-step code walkthrough',
    'Direct live Q&A with real architecture review',
    'Production security & deployment checklist',
    'Verified Digital Pass with instant Join Gate access'
  ],
  faqs: [
    {
      q: 'How and when will I get the Google Meet link?',
      a: 'Immediately after payment you receive a unique Pass ID (PASS-2026-XXXX). Open the Join Gate (/join) 10 minutes before the IST start time with your Pass ID and registered Gmail to unlock the live Meet link.'
    },
    {
      q: 'What if I close the page or lose my Pass ID after paying?',
      a: 'Open the Join Gate (/join) and use "Lost your Pass ID? Recover it with your Razorpay Payment ID" along with your registered Gmail.'
    },
    {
      q: 'Can I switch devices or join from a different Gmail account?',
      a: 'Each Pass ID locks to your first browser/device to prevent sharing, and Google Meet Quick Access stays OFF so only your registered Gmail is admitted. Contact the host if you switched devices.'
    },
    {
      q: 'Is this a live interactive session? What about support?',
      a: 'This is a focused 90-minute live implementation session with interactive Q&A. Seats are capped per batch; reach out to the host support contact prior to the session start for any assistance.'
    }
  ]
};

export function createDefaultWorkshopConfig() {
  return {
    id: 1,
    title: 'Build a Professional Portfolio Without Coding (For Jobs & Internships)',
    subtitle:
      'A focused 90-minute live hands-on masterclass where you will build, customize, and publish a recruiter-ready personal portfolio website without writing a single line of code — only ₹50.',
    host_name: 'Vikash Kumar',
    host_credentials: 'Full-Stack Builder & No-Code Portfolio Mentor',
    host_bio:
      'Helping students and aspiring professionals launch clean, high-converting portfolios and land jobs & internships faster.',
    original_price_inr: DEFAULT_CMS_EXTRAS.original_price_inr,
    price_inr: 50,
    max_seats: 100,
    seats_booked: 34,
    session_start_time: new Date(Date.now() + 3 * 24 * 90 * 90 * 1000).toISOString(),
    session_duration_mins: 90,
    early_join_buffer_mins: 10,
    force_open_gate: false,
    registration_open: true,
    meet_url: 'https://meet.google.com/demo-local-room',
    entry_rules: [
      'Join using the exact Gmail ID you registered with.',
      'Google Meet Quick Access is OFF — unrecognized emails will not be admitted.',
      'Each Pass ID is locked to a single browser/device upon first entry.',
      'Gate opens 10 minutes before the scheduled IST start time.'
    ],
    curriculum_modules: [
      {
        time: '00 - 15 min',
        title: 'Architecture & Threat Modeling',
        description:
          'Eliminating client-side link leaks, replay attacks, and concurrent race conditions.'
      },
      {
        time: '15 - 35 min',
        title: 'Live Payment & Atomic Seat Locking',
        description:
          'HMAC-SHA256 verification, Razorpay webhooks, and PostgreSQL row-level locks.'
      },
      {
        time: '35 - 50 min',
        title: 'Time-Gating & Single-Device Fingerprinting',
        description:
          'Server-side IST window checks and deterministic browser/device hash binding.'
      },
      {
        time: '50 - 90 min',
        title: 'Live Q&A & Production Checklist',
        description:
          'Deployment hardening, Google Meet waiting room workflow, and open engineering questions.'
      }
    ],
    hero_badge: DEFAULT_CMS_EXTRAS.hero_badge,
    banner_text: DEFAULT_CMS_EXTRAS.banner_text,
    target_audience: DEFAULT_CMS_EXTRAS.target_audience,
    support_contact: DEFAULT_CMS_EXTRAS.support_contact,
    learning_outcomes: DEFAULT_CMS_EXTRAS.learning_outcomes,
    bonus_perks: DEFAULT_CMS_EXTRAS.bonus_perks,
    faqs: DEFAULT_CMS_EXTRAS.faqs,
    coupons: DEFAULT_CMS_EXTRAS.coupons,
    poster_enabled: DEFAULT_CMS_EXTRAS.poster_enabled,
    poster_url: DEFAULT_CMS_EXTRAS.poster_url,
    poster_link: DEFAULT_CMS_EXTRAS.poster_link
  };
}
