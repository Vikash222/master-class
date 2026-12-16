import { getSupabaseAdmin } from './_lib/supabase.js';
import { generatePassId, verifyRazorpayWebhookSignature } from './_lib/razorpay.js';
import { resolvePortalOrigin, sendPassConfirmationEmail } from './_lib/email.js';
import { setNoStore } from './_lib/validation.js';

export const config = {
  api: {
    bodyParser: false
  }
};

async function readRawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  setNoStore(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const rawBody = await readRawBody(req);
    const signature = req.headers['x-razorpay-signature'];

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    const event = JSON.parse(rawBody.toString('utf8'));
    if (event.event !== 'payment.captured') {
      return res.status(200).json({ received: true, ignored: event.event });
    }

    const payment = event.payload?.payment?.entity;
    if (!payment?.id || !payment?.order_id) {
      return res.status(400).json({ error: 'Malformed payment payload.' });
    }

    const notes = payment.notes || {};
    const supabase = getSupabaseAdmin();

    const { data: rpcResult, error: rpcError } = await supabase.rpc('register_paid_attendee', {
      p_name: String(notes.name || 'Paid Student').trim(),
      p_gmail: String(notes.gmail || payment.email || '').trim().toLowerCase(),
      p_whatsapp: String(notes.whatsapp || payment.contact || '').trim(),
      p_college_year: String(notes.college_year || 'Not specified').trim(),
      p_razorpay_order_id: String(payment.order_id).trim(),
      p_razorpay_payment_id: String(payment.id).trim(),
      p_amount_paid_inr: Math.round((payment.amount || 0) / 100),
      p_pass_id: generatePassId()
    });

    if (rpcError) {
      console.error('webhook RPC error:', rpcError);
      return res.status(500).json({ error: 'Database error processing webhook.' });
    }

    if (rpcResult?.pass_id && rpcResult?.gmail) {
      await sendPassConfirmationEmail({
        supabase,
        paymentId: String(payment.id).trim(),
        passId: rpcResult.pass_id,
        name: rpcResult.name,
        gmail: rpcResult.gmail,
        portalOrigin: resolvePortalOrigin(req)
      });
    }

    return res.status(200).json({
      received: true,
      status: rpcResult?.status,
      pass_id: rpcResult?.pass_id || null
    });
  } catch (err) {
    console.error('razorpay-webhook error:', err);
    return res.status(500).json({ error: 'Webhook processing failed.' });
  }
}
