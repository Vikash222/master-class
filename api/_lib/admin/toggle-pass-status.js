import { requireAdmin } from '../auth.js';
import { getSupabaseAdmin } from '../supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = requireAdmin(req, res);
  if (!admin) return;

  const { attendee_id, next_status } = req.body || {};
  if (!attendee_id || !['PAID', 'REFUNDED'].includes(next_status)) {
    return res.status(400).json({ error: 'attendee_id and valid next_status (PAID | REFUNDED) are required.' });
  }

  const supabase = getSupabaseAdmin();
  const { data: existing, error: fetchErr } = await supabase
    .from('attendees')
    .select('id, payment_status')
    .eq('id', attendee_id)
    .single();

  if (fetchErr || !existing) {
    return res.status(404).json({ error: 'Attendee not found.' });
  }

  if (existing.payment_status === next_status) {
    return res.status(200).json({ updated: true, payment_status: next_status });
  }

  const { data: updated, error: updErr } = await supabase
    .from('attendees')
    .update({ payment_status: next_status })
    .eq('id', attendee_id)
    .select('id, pass_id, payment_status')
    .single();

  if (updErr || !updated) {
    return res.status(500).json({ error: 'Failed to update pass status.' });
  }

  // Adjust seats_booked when revoking or restoring
  const { data: cfg } = await supabase
    .from('workshop_config')
    .select('seats_booked')
    .eq('id', 1)
    .single();

  if (cfg) {
    const delta = next_status === 'REFUNDED' ? -1 : 1;
    const nextSeats = Math.max(0, (cfg.seats_booked || 0) + delta);
    await supabase
      .from('workshop_config')
      .update({ seats_booked: nextSeats, updated_at: new Date().toISOString() })
      .eq('id', 1);
  }

  return res.status(200).json({ updated: true, attendee: updated });
}
