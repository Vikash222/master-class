import { requireAdmin } from '../_lib/auth.js';
import { getSupabaseAdmin } from '../_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = requireAdmin(req, res);
  if (!admin) return;

  const { attendee_id } = req.body || {};
  if (!attendee_id) {
    return res.status(400).json({ error: 'attendee_id is required.' });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('attendees')
    .update({ device_hash: null, device_bound_at: null })
    .eq('id', attendee_id)
    .select('id, pass_id, device_hash')
    .single();

  if (error || !data) {
    return res.status(500).json({ error: 'Failed to reset device lock.' });
  }

  return res.status(200).json({ reset: true, attendee: data });
}
