import { getSupabaseAdmin } from './_lib/supabase.js';
import { DEFAULT_CMS_EXTRAS } from './_lib/defaults.js';
import { setNoStore } from './_lib/validation.js';

const BASE_PUBLIC_FIELDS =
  'title, subtitle, host_name, host_credentials, host_bio, price_inr, max_seats, seats_booked, session_start_time, session_duration_mins, early_join_buffer_mins, force_open_gate, entry_rules, curriculum_modules';

const EXTENDED_PUBLIC_FIELDS =
  `${BASE_PUBLIC_FIELDS}, original_price_inr, registration_open, poster_enabled, poster_url, poster_link, hero_badge, banner_text, target_audience, support_contact, learning_outcomes, bonus_perks, faqs`;

export default async function handler(req, res) {
  setNoStore(res);
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const supabase = getSupabaseAdmin();
    // Strictly select ONLY public CMS fields — NEVER select meet_url
    let { data, error } = await supabase
      .from('workshop_config')
      .select(EXTENDED_PUBLIC_FIELDS)
      .eq('id', 1)
      .single();

    if (error && (error.code === '42703' || error.code === 'PGRST204')) {
      const fallback = await supabase
        .from('workshop_config')
        .select(BASE_PUBLIC_FIELDS)
        .eq('id', 1)
        .single();
      data = fallback.data ? { ...DEFAULT_CMS_EXTRAS, ...fallback.data } : null;
      error = fallback.error;
    }

    if (error || !data) {
      return res.status(500).json({ error: 'Failed to load workshop configuration.' });
    }

    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const razorpayMode = keyId.startsWith('rzp_live_') ? 'live' : 'test';

    return res.status(200).json({
      ...DEFAULT_CMS_EXTRAS,
      ...data,
      seats_left: Math.max(0, data.max_seats - data.seats_booked),
      razorpay_mode: razorpayMode
    });
  } catch (err) {
    console.error('workshop-public error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
