import { getSupabaseAdmin } from '../_lib/supabase.js';
import {
  getClientIp,
  setAdminCookie,
  signAdminJwt,
  verifyAdminCredentials
} from '../_lib/auth.js';
import { setNoStore } from '../_lib/validation.js';

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export default async function handler(req, res) {
  setNoStore(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const ip = getClientIp(req);
    const supabase = getSupabaseAdmin();

    // 1. Check active IP lockout before verifying password
    const { data: attemptRow } = await supabase
      .from('admin_login_attempts')
      .select('locked_until')
      .eq('ip_address', ip)
      .maybeSingle();

    const nowMs = Date.now();
    if (attemptRow?.locked_until) {
      const lockUntilMs = new Date(attemptRow.locked_until).getTime();
      if (lockUntilMs > nowMs) {
        const minsLeft = Math.ceil((lockUntilMs - nowMs) / 90000);
        return res.status(429).json({
          code: 'RATE_LIMITED',
          locked_until: attemptRow.locked_until,
          error: `Too many failed login attempts. Try again in ${minsLeft} minute(s).`
        });
      }
    }

    const { admin_id, password } = req.body || {};
    const isValid = verifyAdminCredentials(admin_id, password);

    if (!isValid) {
      // Atomic increment & lockout via PostgreSQL RPC
      const { data: failResult, error: failErr } = await supabase.rpc(
        'record_admin_login_failure',
        {
          p_ip: ip,
          p_max_attempts: MAX_ATTEMPTS,
          p_lock_minutes: LOCK_MINUTES
        }
      );

      if (failErr) {
        console.error('record_admin_login_failure error:', failErr);
        return res.status(401).json({ error: 'Invalid admin password.' });
      }

      if (failResult?.locked) {
        return res.status(429).json({
          code: 'RATE_LIMITED',
          locked_until: failResult.locked_until,
          error: `${MAX_ATTEMPTS} failed attempts reached. IP blocked for ${LOCK_MINUTES} minutes.`
        });
      }

      const remaining = Math.max(0, MAX_ATTEMPTS - (failResult?.failed_attempts || 1));
      return res.status(401).json({
        error: `Invalid admin password. ${remaining} attempt(s) remaining before ${LOCK_MINUTES}-minute lockout.`
      });
    }

    // 2. Success — reset rate limit and issue signed HttpOnly JWT cookie
    await supabase.from('admin_login_attempts').delete().eq('ip_address', ip);

    const token = signAdminJwt({ role: 'admin', ip });
    setAdminCookie(req, res, token);

    return res.status(200).json({ authenticated: true });
  } catch (err) {
    console.error('admin login error:', err);
    return res.status(500).json({ error: 'Authentication service error.' });
  }
}
