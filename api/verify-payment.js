import { getSupabaseAdmin } from './_lib/supabase.js';
import { generatePassId, verifyRazorpayPaymentSignature } from './_lib/razorpay.js';
import { resolvePortalOrigin, sendPassConfirmationEmail } from './_lib/email.js';
import { setNoStore, validateAttendeeInput } from './_lib/validation.js';

export default async function handler(req, res) {
  setNoStore(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      attendee
    } = req.body || {};

    if (
      typeof razorpay_order_id !== 'string' ||
      typeof razorpay_payment_id !== 'string' ||
      typeof razorpay_signature !== 'string' ||
      !razorpay_order_id.trim() ||
      !razorpay_payment_id.trim() ||
      !razorpay_signature.trim()
    ) {
      return res.status(400).json({ error: 'Missing required payment verification fields.' });
    }

    const validation = validateAttendeeInput(attendee);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const isValidSig = verifyRazorpayPaymentSignature(
      razorpay_order_id.trim(),
      razorpay_payment_id.trim(),
      razorpay_signature.trim()
    );

    if (!isValidSig) {
      return res.status(400).json({ error: 'Invalid payment signature. Verification rejected.' });
    }

    const supabase = getSupabaseAdmin();
    const { data: config } = await supabase
      .from('workshop_config')
      .select('price_inr')
      .eq('id', 1)
      .single();

    const { data: rpcResult, error: rpcError } = await supabase.rpc('register_paid_attendee', {
      p_name: validation.data.name,
      p_gmail: validation.data.gmail,
      p_whatsapp: validation.data.whatsapp,
      p_college_year: validation.data.college_year,
      p_razorpay_order_id: razorpay_order_id.trim(),
      p_razorpay_payment_id: razorpay_payment_id.trim(),
      p_amount_paid_inr: config?.price_inr ?? 50,
      p_pass_id: generatePassId()
    });

    if (rpcError) {
      console.error('register_paid_attendee RPC error:', rpcError);
      return res.status(500).json({ error: 'Failed to finalize registration.' });
    }

    if (rpcResult?.status === 'BATCH_FULL') {
      return res.status(409).json({
        code: 'BATCH_FULL',
        error: 'Seats filled before verification completed. Contact host for refund/support.'
      });
    }

    const emailResult = await sendPassConfirmationEmail({
      supabase,
      paymentId: razorpay_payment_id.trim(),
      passId: rpcResult.pass_id,
      name: rpcResult.name,
      gmail: rpcResult.gmail,
      portalOrigin: resolvePortalOrigin(req)
    });

    return res.status(200).json({
      verified: true,
      pass_id: rpcResult.pass_id,
      name: rpcResult.name,
      gmail: rpcResult.gmail,
      razorpay_payment_id: razorpay_payment_id.trim(),
      idempotent: rpcResult.status === 'ALREADY_REGISTERED',
      email_sent: Boolean(emailResult?.sent)
    });
  } catch (err) {
    console.error('verify-payment error:', err);
    return res.status(500).json({ error: 'Payment verification failed.' });
  }
}
