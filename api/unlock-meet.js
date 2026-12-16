import { getSupabaseAdmin } from './_lib/supabase.js';
import { isSafeHttpsUrl, isValidDeviceHash, setNoStore } from './_lib/validation.js';

export default async function handler(req, res) {
  setNoStore(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { pass_id, gmail, device_fingerprint } = req.body || {};

    if (!pass_id?.trim() || !gmail?.trim() || !isValidDeviceHash(device_fingerprint)) {
      return res.status(400).json({
        code: 'INVALID_INPUT',
        error: 'Valid Pass ID, Registered Gmail ID, and browser device verification are required.'
      });
    }

    const normalizedPass = pass_id.trim().toUpperCase();
    const normalizedGmail = gmail.trim().toLowerCase();
    const incomingDevice = device_fingerprint.trim().toLowerCase();

    const supabase = getSupabaseAdmin();

    // 1. Verify attendee payment_status === 'PAID' and case-insensitive Gmail match
    const { data: attendee, error: attErr } = await supabase
      .from('attendees')
      .select('id, pass_id, name, gmail, payment_status, device_hash')
      .eq('pass_id', normalizedPass)
      .maybeSingle();

    if (attErr) {
      return res.status(500).json({ error: 'Database lookup failed.' });
    }

    if (
      !attendee ||
      attendee.payment_status !== 'PAID' ||
      attendee.gmail.toLowerCase() !== normalizedGmail
    ) {
      return res.status(403).json({
        code: 'INVALID_PASS',
        error: 'Invalid Pass ID, unpaid registration, or Gmail does not match our records.'
      });
    }

    // 2. Fetch workshop schedule & server-side Meet URL
    const { data: config, error: cfgErr } = await supabase
      .from('workshop_config')
      .select(
        'title, session_start_time, session_duration_mins, early_join_buffer_mins, force_open_gate, meet_url'
      )
      .eq('id', 1)
      .single();

    if (cfgErr || !config) {
      return res.status(500).json({ error: 'Workshop schedule unavailable.' });
    }

    // 3. Server-side time-gating check (unless host force_open_gate is true)
    if (!config.force_open_gate) {
      const nowMs = Date.now();
      const startMs = new Date(config.session_start_time).getTime();
      if (Number.isNaN(startMs)) {
        return res.status(500).json({ error: 'Invalid workshop schedule configured.' });
      }

      const openAtMs = startMs - config.early_join_buffer_mins * 90 * 1000;
      const closeAtMs = startMs + config.session_duration_mins * 90 * 1000;

      if (nowMs < openAtMs) {
        return res.status(403).json({
          code: 'TOO_EARLY',
          opens_at: new Date(openAtMs).toISOString(),
          seconds_remaining: Math.max(1, Math.ceil((openAtMs - nowMs) / 1000)),
          error: `Join gate opens ${config.early_join_buffer_mins} minutes before the session starts.`
        });
      }

      if (nowMs > closeAtMs) {
        return res.status(403).json({
          code: 'SESSION_ENDED',
          error: 'This masterclass session has already concluded.'
        });
      }
    }

    // 4. Single-Device Lock check & atomic bind
    if (!attendee.device_hash) {
      const { data: boundRow, error: bindErr } = await supabase
        .from('attendees')
        .update({
          device_hash: incomingDevice,
          device_bound_at: new Date().toISOString()
        })
        .eq('id', attendee.id)
        .is('device_hash', null)
        .select('device_hash')
        .maybeSingle();

      if (bindErr) {
        return res.status(500).json({ error: 'Could not bind device lock.' });
      }

      if (!boundRow) {
        const { data: recheck } = await supabase
          .from('attendees')
          .select('device_hash')
          .eq('id', attendee.id)
          .single();
        if (recheck?.device_hash !== incomingDevice) {
          return res.status(403).json({
            code: 'DEVICE_BLOCKED',
            error:
              'This pass is already locked to another device. Contact host if you switched devices.'
          });
        }
      }
    } else if (attendee.device_hash !== incomingDevice) {
      return res.status(403).json({
        code: 'DEVICE_BLOCKED',
        error:
          'This pass is already locked to another device. Contact host if you switched devices.'
      });
    }

    // 5. All checks passed — return verified HTTPS Meet URL
    const meetUrl = config.meet_url?.trim() || process.env.MEET_URL?.trim() || '';
    if (!isSafeHttpsUrl(meetUrl)) {
      return res.status(503).json({
        code: 'MEET_NOT_CONFIGURED',
        error: 'The host has not published a valid Google Meet link yet. Please check back shortly.'
      });
    }

    return res.status(200).json({
      authorized: true,
      meetUrl,
      attendeeName: attendee.name,
      sessionTitle: config.title
    });
  } catch (err) {
    console.error('unlock-meet error:', err);
    return res.status(500).json({ error: 'Unable to verify join pass.' });
  }
}
