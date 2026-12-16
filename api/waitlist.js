import { getSupabaseAdmin } from './_lib/supabase.js';
import { sendAutoReplyEmail } from './_lib/email.js';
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

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('waitlist').insert(validation.data);

    if (error) {
      return res.status(500).json({ error: 'Failed to join waitlist.' });
    }

    const emailRes = await sendAutoReplyEmail({
      to: validation.data.gmail,
      subject: 'You are on the Masterclass Waitlist',
      heading: 'Waitlist Spot Confirmed',
      message: `Hi ${validation.data.name}, you are on the priority waitlist. We will notify you on WhatsApp (${validation.data.whatsapp}) or this Gmail if a seat opens up.`
    });

    return res.status(200).json({ joined: true, email_sent: Boolean(emailRes?.sent) });
  } catch (err) {
    console.error('waitlist error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
