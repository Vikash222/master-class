import { getSupabaseAdmin } from './_lib/supabase.js';
import { getRazorpayClient } from './_lib/razorpay.js';
import { setNoStore, validateAttendeeInput } from './_lib/validation.js';

export default async function handler(req, res) {
  setNoStore(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const validation = validateAttendeeInput(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }
    const { name, gmail, whatsapp, college_year } = validation.data;

    const supabase = getSupabaseAdmin();

    // Prevent duplicate paid registrations for the same Gmail
    const { data: existingPaid, error: dupErr } = await supabase
      .from('attendees')
      .select('pass_id')
      .eq('gmail', gmail)
      .eq('payment_status', 'PAID')
      .maybeSingle();

    if (dupErr) {
      return res.status(500).json({ error: 'Unable to verify existing registrations.' });
    }

    if (existingPaid) {
      return res.status(409).json({
        code: 'ALREADY_REGISTERED',
        error:
          'This Gmail ID already has a confirmed seat. Use Pass Recovery on the Join Gate if you lost your Pass ID.'
      });
    }

    const { data: config, error: cfgErr } = await supabase
      .from('workshop_config')
      .select('title, price_inr, max_seats, seats_booked, registration_open, coupons')
      .eq('id', 1)
      .single();

    if (cfgErr || !config) {
      return res.status(500).json({ error: 'Workshop configuration unavailable.' });
    }

    if (config.registration_open === false) {
      return res.status(403).json({
        code: 'REGISTRATION_CLOSED',
        error: 'Registrations are currently closed by the host.'
      });
    }

    if (config.seats_booked >= config.max_seats) {
      return res.status(409).json({
        code: 'BATCH_FULL',
        error: 'Batch is full. Please join the waitlist.'
      });
    }

    let finalPriceInr = Math.max(1, Number(config.price_inr));
    const rawCoupon =
      typeof req.body?.coupon_code === 'string' ? req.body.coupon_code.trim().toUpperCase() : '';
    if (rawCoupon && Array.isArray(config.coupons)) {
      const match = config.coupons.find(
        (c) => c?.active !== false && String(c?.code || '').trim().toUpperCase() === rawCoupon
      );
      if (match) {
        finalPriceInr = Math.max(1, finalPriceInr - Math.max(0, Math.round(Number(match.discount_inr) || 0)));
      }
    }

    const amountPaise = Math.max(100, Math.round(finalPriceInr * 100));
    const razorpay = getRazorpayClient();

    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `mc_${Date.now()}`,
      notes: { name, gmail, whatsapp, college_year, coupon_code: rawCoupon || '' }
    });

    return res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID,
      workshop_title: config.title
    });
  } catch (err) {
    console.error('create-order error:', err);
    return res.status(500).json({ error: 'Unable to create payment order.' });
  }
}
