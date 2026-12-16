import { requireAdmin } from '../_lib/auth.js';
import { getSupabaseAdmin } from '../_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = requireAdmin(req, res);
  if (!admin) return;

  const { feedback_id } = req.body || {};
  if (!feedback_id) {
    return res.status(400).json({ error: 'feedback_id is required.' });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('feedback').delete().eq('id', feedback_id);

  if (error) {
    return res.status(500).json({ error: 'Failed to delete feedback.' });
  }

  return res.status(200).json({ deleted: true, feedback_id });
}
