import { getSupabaseAdmin } from './_lib/supabase.js';
import { setNoStore } from './_lib/validation.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function handler(req, res) {
  setNoStore(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { gmail, razorpay_payment_id } = req.body || {};
    const normalizedGmail = typeof gmail === 'string' ? gmail.trim().toLowerCase() : '';
    const paymentId = typeof razorpay_payment_id === 'string' ? razorpay_payment_id.trim() : '';

    if (!EMAIL_RE.test(normalizedGmail) || !paymentId.startsWith('pay_') || paymentId.length < 8) {
      return res.status(400).json({
        error: 'Enter your registered Gmail ID and a valid Razorpay Payment ID (e.g. pay_...).'
      });
    }

    const supabase = getSupabaseAdmin();
    const { data: attendee, error } = await supabase
      .from('attendees')
      .select('pass_id, name, gmail, payment_status')
      .eq('razorpay_payment_id', paymentId)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: 'Unable to look up pass right now.' });
    }

    if (
      !attendee ||
      attendee.payment_status !== 'PAID' ||
      attendee.gmail.toLowerCase() !== normalizedGmail
    ) {
      return res.status(404).json({
        error: 'No paid registration found matching that Gmail ID and Payment ID.'
      });
    }

    return res.status(200).json({
      found: true,
      pass_id: attendee.pass_id,
      name: attendee.name,
      gmail: attendee.gmail
    });
  } catch (err) {
    console.error('recover-pass error:', err);
    return res.status(500).json({ error: 'Pass recovery failed.' });
  }
}
