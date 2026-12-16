import { requireAdmin } from '../_lib/auth.js';
import { DEFAULT_CMS_EXTRAS } from '../_lib/defaults.js';
import { getSupabaseAdmin } from '../_lib/supabase.js';
import { isSafeHttpsUrl } from '../_lib/validation.js';

const EXTENDED_KEYS = [
  'original_price_inr',
  'registration_open',
  'payment_sound',
  'poster_enabled',
  'poster_url',
  'poster_link',
  'hero_badge',
  'banner_text',
  'target_audience',
  'support_contact',
  'learning_outcomes',
  'bonus_perks',
  'faqs',
  'coupons'
];

export default async function handler(req, res) {
  const admin = requireAdmin(req, res);
  if (!admin) return;

  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('workshop_config')
      .select('*')
      .eq('id', 1)
      .single();

    if (error || !data) {
      return res.status(500).json({ error: 'Failed to load CMS config.' });
    }

    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const maskedKey =
      keyId.length > 10 ? `${keyId.slice(0, 9)}••••${keyId.slice(-4)}` : keyId ? 'Configured' : 'Not Set';

    return res.status(200).json({
      config: { ...DEFAULT_CMS_EXTRAS, ...data },
      env_payment: {
        razorpay_key_id_masked: maskedKey,
        razorpay_mode: keyId.startsWith('rzp_live_') ? 'live' : 'test'
      }
    });
  }

  if (req.method === 'PUT') {
    const body = req.body || {};
    const updatePayload = {
      updated_at: new Date().toISOString()
    };

    if (typeof body.title === 'string') updatePayload.title = body.title.trim();
    if (typeof body.subtitle === 'string') updatePayload.subtitle = body.subtitle.trim();
    if (typeof body.host_name === 'string') updatePayload.host_name = body.host_name.trim();
    if (typeof body.host_credentials === 'string')
      updatePayload.host_credentials = body.host_credentials.trim();
    if (typeof body.host_bio === 'string') updatePayload.host_bio = body.host_bio.trim();

    if (typeof body.hero_badge === 'string') updatePayload.hero_badge = body.hero_badge.trim();
    if (typeof body.banner_text === 'string') updatePayload.banner_text = body.banner_text.trim();
    if (typeof body.target_audience === 'string')
      updatePayload.target_audience = body.target_audience.trim();
    if (typeof body.support_contact === 'string')
      updatePayload.support_contact = body.support_contact.trim();

    if (body.original_price_inr !== undefined) {
      const origPrice = Number(body.original_price_inr);
      if (!Number.isFinite(origPrice) || origPrice < 1) {
        return res.status(400).json({ error: 'Original price must be at least ₹1.' });
      }
      updatePayload.original_price_inr = Math.round(origPrice);
    }

    if (body.price_inr !== undefined) {
      const price = Number(body.price_inr);
      if (!Number.isFinite(price) || price < 1) {
        return res.status(400).json({ error: 'Price must be at least ₹1.' });
      }
      updatePayload.price_inr = Math.round(price);
    }

    if (body.max_seats !== undefined) {
      const seats = Number(body.max_seats);
      if (!Number.isFinite(seats) || seats < 1) {
        return res.status(400).json({ error: 'Max seats must be at least 1.' });
      }
      updatePayload.max_seats = Math.round(seats);
    }

    if (typeof body.session_start_time === 'string') {
      const parsed = new Date(body.session_start_time);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ error: 'Invalid session start date/time.' });
      }
      updatePayload.session_start_time = parsed.toISOString();
    }

    if (body.session_duration_mins !== undefined) {
      const dur = Number(body.session_duration_mins);
      if (!Number.isFinite(dur) || dur < 10) {
        return res.status(400).json({ error: 'Session duration must be at least 10 minutes.' });
      }
      updatePayload.session_duration_mins = Math.round(dur);
    }

    if (body.early_join_buffer_mins !== undefined) {
      const buf = Number(body.early_join_buffer_mins);
      if (!Number.isFinite(buf) || buf < 0) {
        return res.status(400).json({ error: 'Early join buffer cannot be negative.' });
      }
      updatePayload.early_join_buffer_mins = Math.round(buf);
    }

    if (typeof body.force_open_gate === 'boolean') {
      updatePayload.force_open_gate = body.force_open_gate;
    }

    if (typeof body.registration_open === 'boolean') {
      updatePayload.registration_open = body.registration_open;
    }

    if (typeof body.payment_sound === 'string') {
      updatePayload.payment_sound = body.payment_sound.trim();
    }

    if (typeof body.poster_enabled === 'boolean') {
      updatePayload.poster_enabled = body.poster_enabled;
    }

    if (typeof body.poster_url === 'string') {
      updatePayload.poster_url = body.poster_url.trim();
    }

    if (typeof body.poster_link === 'string') {
      updatePayload.poster_link = body.poster_link.trim();
    }

    if (typeof body.meet_url === 'string') {
      const trimmedMeet = body.meet_url.trim();
      if (trimmedMeet && !isSafeHttpsUrl(trimmedMeet)) {
        return res.status(400).json({ error: 'Google Meet URL must start with https://' });
      }
      updatePayload.meet_url = trimmedMeet;
    }

    if (Array.isArray(body.entry_rules)) {
      updatePayload.entry_rules = body.entry_rules.map((r) => String(r).trim()).filter(Boolean);
    }

    if (Array.isArray(body.bonus_perks)) {
      updatePayload.bonus_perks = body.bonus_perks.map((p) => String(p).trim()).filter(Boolean);
    }

    if (Array.isArray(body.curriculum_modules)) {
      updatePayload.curriculum_modules = body.curriculum_modules.map((m) => ({
        time: String(m?.time || '').trim(),
        title: String(m?.title || '').trim(),
        description: String(m?.description || '').trim()
      }));
    }

    if (Array.isArray(body.learning_outcomes)) {
      updatePayload.learning_outcomes = body.learning_outcomes.map((o) => ({
        title: String(o?.title || '').trim(),
        description: String(o?.description || '').trim()
      }));
    }

    if (Array.isArray(body.faqs)) {
      updatePayload.faqs = body.faqs.map((f) => ({
        q: String(f?.q || '').trim(),
        a: String(f?.a || '').trim()
      }));
    }

    if (Array.isArray(body.coupons)) {
      updatePayload.coupons = body.coupons
        .map((c) => ({
          code: String(c?.code || '').trim().toUpperCase(),
          discount_inr: Math.max(1, Math.round(Number(c?.discount_inr) || 0)),
          active: c?.active !== false
        }))
        .filter((c) => c.code.length > 0);
    }

    let { data, error } = await supabase
      .from('workshop_config')
      .update(updatePayload)
      .eq('id', 1)
      .select('*')
      .single();

    if (error && error.code === '42703') {
      for (const k of EXTENDED_KEYS) delete updatePayload[k];
      const retry = await supabase
        .from('workshop_config')
        .update(updatePayload)
        .eq('id', 1)
        .select('*')
        .single();
      data = retry.data ? { ...DEFAULT_CMS_EXTRAS, ...retry.data } : null;
      error = retry.error;
    }

    if (error) {
      return res.status(500).json({ error: 'Failed to update workshop config.' });
    }

    return res.status(200).json({ config: { ...DEFAULT_CMS_EXTRAS, ...data } });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
