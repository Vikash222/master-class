import { getSupabaseAdmin } from './_lib/supabase.js';
import { DEFAULT_CMS_EXTRAS } from './_lib/defaults.js';
import { setNoStore } from './_lib/validation.js';

export default async function handler(req, res) {
  setNoStore(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!rawCode) {
      return res.status(400).json({ error: 'Please enter a coupon code.' });
    }

    const supabase = getSupabaseAdmin();
    let { data: config, error } = await supabase
      .from('workshop_config')
      .select('price_inr, coupons')
      .eq('id', 1)
      .single();

    if (error && error.code === '42703') {
      const fallback = await supabase
        .from('workshop_config')
        .select('price_inr')
        .eq('id', 1)
        .single();
      config = fallback.data ? { ...fallback.data, coupons: DEFAULT_CMS_EXTRAS.coupons } : null;
      error = fallback.error;
    }

    if (error || !config) {
      return res.status(500).json({ error: 'Unable to validate coupon.' });
    }

    const coupons = Array.isArray(config.coupons) ? config.coupons : [];
    const match = coupons.find(
      (c) => c?.active !== false && String(c?.code || '').trim().toUpperCase() === rawCode
    );

    if (!match) {
      return res.status(404).json({ error: 'Invalid or expired coupon code.' });
    }

    const basePrice = Math.max(1, Number(config.price_inr) || 50);
    const discount = Math.max(0, Math.round(Number(match.discount_inr) || 0));
    const finalPrice = Math.max(1, basePrice - discount);
    const appliedDiscount = basePrice - finalPrice;

    return res.status(200).json({
      valid: true,
      code: rawCode,
      discount_inr: appliedDiscount,
      final_price_inr: finalPrice
    });
  } catch (err) {
    console.error('apply-coupon error:', err);
    return res.status(500).json({ error: 'Coupon validation failed.' });
  }
}
