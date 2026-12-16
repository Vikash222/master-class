import { clearAdminCookie } from '../_lib/auth.js';
import { setNoStore } from '../_lib/validation.js';

export default async function handler(req, res) {
  setNoStore(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  clearAdminCookie(req, res);
  return res.status(200).json({ authenticated: false });
}
