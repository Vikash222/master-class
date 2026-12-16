import { getSupabaseAdmin } from './_lib/supabase.js';
import { sendAutoReplyEmail } from './_lib/email.js';
import { setNoStore } from './_lib/validation.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function handler(req, res) {
  setNoStore(res);
  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('feedback')
      .select('id, name, college_year, rating, comment, created_at')
      .order('created_at', { ascending: false })
      .limit(12);

    if (error) {
      return res.status(500).json({ error: 'Failed to load feedback.' });
    }
    return res.status(200).json({ feedback: data || [] });
  }

  if (req.method === 'POST') {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
      const gmail = typeof req.body?.gmail === 'string' ? req.body.gmail.trim().toLowerCase().slice(0, 120) : '';
      const college_year = typeof req.body?.college_year === 'string' ? req.body.college_year.trim().slice(0, 80) : '';
      const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 500) : '';
      const rating = Number(req.body?.rating);

      if (!name || !comment || !Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Please provide your name, rating (1-5), and feedback.' });
      }

      const { data, error } = await supabase
        .from('feedback')
        .insert({ name, gmail, college_year, rating, comment })
        .select('id, name, college_year, rating, comment, created_at')
        .single();

      if (error) {
        return res.status(500).json({ error: 'Failed to save feedback.' });
      }

      let emailSent = false;
      if (gmail && EMAIL_RE.test(gmail)) {
        const resEmail = await sendAutoReplyEmail({
          to: gmail,
          subject: 'Thanks for your Masterclass feedback!',
          heading: 'Feedback Received',
          message: `Hi ${name}, thank you for sharing your ${rating}/5 feedback. We appreciate your input and look forward to seeing you in future sessions.`
        });
        emailSent = Boolean(resEmail?.sent);
      }

      return res.status(200).json({ submitted: true, item: data, email_sent: emailSent });
    } catch (err) {
      console.error('feedback error:', err);
      return res.status(500).json({ error: 'Unable to submit feedback.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
