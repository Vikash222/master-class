function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIST(iso) {
  if (!iso) return 'Scheduled IST';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Scheduled IST';
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(d) + ' IST'
  );
}

export function resolvePortalOrigin(req) {
  if (process.env.PORTAL_BASE_URL) {
    return process.env.PORTAL_BASE_URL.replace(/\/+$/, '');
  }
  const host = req?.headers?.['x-forwarded-host'] || req?.headers?.host;
  if (!host) return '';
  const proto =
    req.headers?.['x-forwarded-proto'] ||
    (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
  return `${proto}://${host}`;
}

/**
 * Sends a single idempotent confirmation email with Pass ID & Join Gate link
 * via Resend API when RESEND_API_KEY and EMAIL_FROM are configured.
 * Never includes the secret Meet URL.
 */
export async function sendPassConfirmationEmail({
  supabase,
  paymentId,
  passId,
  name,
  gmail,
  portalOrigin
}) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from || !gmail) {
    return { sent: false, skipped: true };
  }

  let claimed = true;
  if (supabase && paymentId) {
    const { data: claimData, error: claimErr } = await supabase
      .from('attendees')
      .update({ confirmation_email_sent: true })
      .eq('razorpay_payment_id', paymentId)
      .eq('confirmation_email_sent', false)
      .select('id')
      .maybeSingle();

    if (!claimErr && !claimData) {
      return { sent: false, alreadySent: true };
    }
    if (claimErr && !String(claimErr.message || '').includes('confirmation_email_sent')) {
      claimed = false;
    }
  }

  let sessionTitle = 'Live Masterclass';
  let sessionTimeIST = 'Scheduled IST';
  if (supabase) {
    const { data: cfg } = await supabase
      .from('workshop_config')
      .select('title, session_start_time')
      .eq('id', 1)
      .single();
    if (cfg?.title) sessionTitle = cfg.title;
    if (cfg?.session_start_time) sessionTimeIST = formatIST(cfg.session_start_time);
  }

  const joinPath = `/join?pass=${encodeURIComponent(passId)}`;
  const joinUrl = portalOrigin ? `${portalOrigin}${joinPath}` : joinPath;

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 590px; margin: 0 auto; color: #18181b; background: #fafaf9; padding: 24px; border-radius: 16px;">
      <div style="background: #18181b; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <p style="margin: 0; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #34d399; font-weight: 700;">Verified Masterclass Pass</p>
        <h1 style="margin: 8px 0 0; font-size: 20px; line-height: 1.3;">${escapeHtml(sessionTitle)}</h1>
        <p style="margin: 6px 0 0; font-size: 13px; color: #d4d4d8;">${escapeHtml(sessionTimeIST)}</p>
      </div>
      <div style="background: #ffffff; padding: 24px; border: 1px solid #e7e5e4; border-top: 0; border-radius: 0 0 12px 12px;">
        <p style="margin: 0 0 16px; font-size: 14px;">Hi <strong>${escapeHtml(name)}</strong>, your seat is confirmed.</p>
        <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px; padding: 14px 16px; margin-bottom: 16px;">
          <p style="margin: 0; font-size: 11px; text-transform: uppercase; color: #047857; font-weight: 700;">Your Pass ID</p>
          <p style="margin: 4px 0 0; font-family: monospace; font-size: 20px; font-weight: 700; color: #09090b;">${escapeHtml(passId)}</p>
        </div>
        <p style="margin: 0 0 16px; font-size: 13px; color: #3f3f46;">
          Admit Gmail ID: <strong>${escapeHtml(gmail)}</strong><br/>
          Only this exact Gmail will be admitted from the Google Meet Waiting Room, and your Pass ID locks to your first browser/device on entry.
        </p>
        <a href="${escapeHtml(joinUrl)}" style="display: inline-block; background: #18181b; color: #ffffff; text-decoration: none; font-weight: 900; font-size: 14px; padding: 12px 20px; border-radius: 10px;">
          Open Student Join Gate
        </a>
      </div>
    </div>
  `;

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: [gmail],
        subject: `Your Masterclass Pass: ${passId}`,
        html
      })
    });

    if (!resp.ok) {
      if (claimed && supabase && paymentId) {
        await supabase
          .from('attendees')
          .update({ confirmation_email_sent: false })
          .eq('razorpay_payment_id', paymentId);
      }
      return { sent: false };
    }
    return { sent: true };
  } catch {
    if (claimed && supabase && paymentId) {
      await supabase
        .from('attendees')
        .update({ confirmation_email_sent: false })
        .eq('razorpay_payment_id', paymentId);
    }
    return { sent: false };
  }
}

/**
 * Sends a generic automatic email reply (e.g. Waitlist confirmation, Feedback thank-you)
 * via Resend API when RESEND_API_KEY and EMAIL_FROM are configured.
 */
export async function sendAutoReplyEmail({ to, subject, heading, message }) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from || !to) {
    return { sent: false, skipped: true };
  }

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 540px; margin: 0 auto; color: #18181b; background: #fafaf9; padding: 24px; border-radius: 16px;">
      <div style="background: #18181b; color: #ffffff; padding: 18px 22px; border-radius: 12px 12px 0 0;">
        <p style="margin: 0; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #34d399; font-weight: 700;">Masterclass Portal</p>
        <h2 style="margin: 6px 0 0; font-size: 18px;">${escapeHtml(heading)}</h2>
      </div>
      <div style="background: #ffffff; padding: 22px; border: 1px solid #e7e5e4; border-top: 0; border-radius: 0 0 12px 12px; font-size: 14px; line-height: 1.6; color: #3f3f46;">
        <p style="margin: 0;">${escapeHtml(message)}</p>
      </div>
    </div>
  `;

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html
      })
    });
    return { sent: resp.ok };
  } catch {
    return { sent: false };
  }
}
