import { requireAdmin } from '../_lib/auth.js';
import { getSupabaseAdmin } from '../_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = requireAdmin(req, res);
  if (!admin) return;

  const supabase = getSupabaseAdmin();
  const { data: attendees, error } = await supabase
    .from('attendees')
    .select(
      'id, pass_id, name, gmail, whatsapp, college_year, razorpay_payment_id, amount_paid_inr, payment_status, device_hash, device_bound_at, created_at'
    )
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({ error: 'Failed to fetch attendees.' });
  }

  const { data: waitlist, error: waitErr } = await supabase
    .from('waitlist')
    .select('id, name, gmail, whatsapp, college_year, created_at')
    .order('created_at', { ascending: false });

  if (waitErr) {
    return res.status(500).json({ error: 'Failed to fetch waitlist.' });
  }

  const waitlistRows = waitlist || [];

  const { data: feedbackRows } = await supabase
    .from('feedback')
    .select('id, name, gmail, college_year, rating, comment, created_at')
    .order('created_at', { ascending: false });

  return res.status(200).json({
    attendees: attendees || [],
    waitlist: waitlistRows,
    waitlist_count: waitlistRows.length,
    feedback: feedbackRows || []
  });
}
