import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, AlertTriangle, Loader2, Lock, CheckCircle2, CreditCard, Gift, Sparkles, Tag } from 'lucide-react';
import DigitalPassCard from './DigitalPassCard.jsx';
import { formatISTDateTime } from '../utils/formatters.js';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function RegistrationModal({ workshop, onClose, onSuccess }) {
  const [form, setForm] = useState({
    name: '',
    gmail: '',
    whatsapp: '',
    college_year: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [alreadyPaid, setAlreadyPaid] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [demoOrder, setDemoOrder] = useState(null);
  const [passData, setPassData] = useState(null);

  const effectivePrice = appliedCoupon ? appliedCoupon.final_price_inr : workshop.price_inr;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const verifyPayment = async ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) => {
    try {
      const verifyRes = await fetch('/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
          attendee: form
        })
      });
      const verifyJson = await verifyRes.json();
      if (!verifyRes.ok || !verifyJson.verified) {
        setError(
          verifyJson.error ||
          `Payment verification failed. Save payment ID: ${razorpay_payment_id}`
        );
        setDemoOrder(null);
        setSubmitting(false);
        return;
      }
      setDemoOrder(null);
      setPassData(verifyJson);
      setSubmitting(false);
      if (onSuccess) onSuccess();
    } catch {
      setError(
        `Network error during verification. If debited, save your Payment ID (${razorpay_payment_id}) and contact the host.`
      );
      setDemoOrder(null);
      setSubmitting(false);
    }
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponLoading(true);
    setCouponError('');
    try {
      const res = await fetch('/api/apply-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setCouponError(data.error || 'Invalid coupon code.');
        return;
      }
      setAppliedCoupon(data);
    } catch {
      setCouponError('Unable to verify coupon right now.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAlreadyPaid(false);
    setSubmitting(true);

    try {
      const orderRes = await fetch('/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          coupon_code: appliedCoupon?.code || ''
        })
      });
      const orderJson = await orderRes.json();

      if (!orderRes.ok) {
        if (orderJson.code === 'ALREADY_REGISTERED') setAlreadyPaid(true);
        throw new Error(orderJson.error || 'Could not initiate payment order.');
      }

      if (orderJson.demo_mode) {
        setDemoOrder(orderJson);
        setSubmitting(false);
        return;
      }

      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded) {
        throw new Error('Failed to load Razorpay Checkout SDK. Check your connection.');
      }

      const rzp = new window.Razorpay({
        key: orderJson.key_id,
        amount: orderJson.amount,
        currency: orderJson.currency,
        name: 'Masterclass Portal',
        description: orderJson.workshop_title,
        order_id: orderJson.order_id,
        prefill: {
          name: form.name.trim(),
          email: form.gmail.trim(),
          contact: form.whatsapp.trim()
        },
        theme: { color: '#18181b' },
        handler: async (response) => {
          await verifyPayment(response);
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
          }
        }
      });

      rzp.on('payment.failed', (resp) => {
        setError(resp?.error?.description || 'Payment failed or was cancelled.');
        setSubmitting(false);
      });

      rzp.open();
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      setSubmitting(false);
    }
  };

  const handleDemoSuccess = async () => {
    if (!demoOrder) return;
    setSubmitting(true);
    setError('');
    const randomId = Math.random().toString(36).slice(2, 10).toUpperCase();
    await verifyPayment({
      razorpay_order_id: demoOrder.order_id,
      razorpay_payment_id: `pay_demo_${randomId}`,
      razorpay_signature: 'demo_local_signature'
    });
  };

  const handleDemoFail = () => {
    setDemoOrder(null);
    setError('Demo payment failed or was cancelled by user.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/90 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-stone-200 rounded-2xl shadow-xl max-w-lg w-full p-6 relative my-8">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="no-print absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-stone-100 disabled:opacity-40"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {passData ? (
          <DigitalPassCard
            passData={passData}
            sessionTitle={workshop.title}
            sessionTimeIST={formatISTDateTime(workshop.session_start_time)}
            sessionStartIso={workshop.session_start_time}
            sessionDurationMins={workshop.session_duration_mins}
            onClose={onClose}
          />
        ) : demoOrder ? (
          <div className="space-y-5">
            <div className="pr-8">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                <CreditCard className="w-3 h-3" /> Local Demo Payment Simulator
              </span>
              <h2 className="text-xl font-bold text-zinc-950 mt-2">
                Test Checkout — ₹{Math.round(demoOrder.amount / 100)}
              </h2>
              <p className="text-xs text-zinc-500 mt-1">
                Simulates Razorpay payment success/failure locally without real charges.
              </p>
            </div>

            <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Order ID:</span>
                <span className="font-mono font-semibold text-zinc-900">{demoOrder.order_id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Student:</span>
                <span className="font-semibold text-zinc-900">{form.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Admit Gmail:</span>
                <span className="font-semibold text-zinc-900">{form.gmail}</span>
              </div>
              <div className="flex justify-between gap-2 pt-1 border-t border-stone-200">
                <span className="text-zinc-900 font-semibold">Amount:</span>
                <span className="font-bold text-emerald-700 text-sm">
                  ₹{Math.round(demoOrder.amount / 100)} INR
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={handleDemoSuccess}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-900 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-90 shadow-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating Verified Pass...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Simulate Payment Success (Issue Pass)
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDemoFail}
                className="w-full px-5 py-2.5 rounded-xl border border-stone-300 bg-white text-zinc-700 font-semibold text-xs hover:bg-stone-50 disabled:opacity-90"
              >
                Simulate Payment Failed / Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-5 pr-8">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-emerald-700 mb-1">
                Verified Seat Checkout
              </span>
              <h2 className="text-xl font-bold text-zinc-950">Reserve Your Seat</h2>
              <p className="text-sm text-zinc-900 mt-1">
                {workshop.title} —{' '}
                {(workshop.original_price_inr ?? 399) > workshop.price_inr && (
                  <span className="text-zinc-400 line-through mr-1.5">
                    ₹{workshop.original_price_inr ?? 399}
                  </span>
                )}
                <span className="font-bold text-zinc-950">₹{effectivePrice}</span>
                {appliedCoupon && (
                  <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Gift className="w-3 h-3" /> -₹{appliedCoupon.discount_inr} ({appliedCoupon.code})
                  </span>
                )}
              </p>
            </div>

            <div className="mb-4 bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-900 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-950 leading-relaxed">
                <strong>Important:</strong> Only this exact Gmail will be admitted from Google Meet
                Waiting Room. Double-check for typos before paying.
              </p>
            </div>

            {error && (
              <div className="mb-4 bg-rose-50 text-rose-900 text-xs sm:text-sm rounded-xl p-3.5 border border-rose-200 space-y-2">
                <p>{error}</p>
                {alreadyPaid && (
                  <Link
                    to="/join"
                    onClick={onClose}
                    className="inline-block text-xs font-semibold text-zinc-950 underline hover:text-emerald-700"
                  >
                    Open Join Gate &amp; Recover Pass →
                  </Link>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Google Meet Gmail ID *
                </label>
                <input
                  type="email"
                  required
                  value={form.gmail}
                  onChange={(e) => setForm({ ...form, gmail: e.target.value })}
                  placeholder="yourname@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    College / Year *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.college_year}
                    onChange={(e) => setForm({ ...form, college_year: e.target.value })}
                    placeholder="e.g. NIT Patna / 3rd Year"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                  />
                </div>
              </div>

              {/* Coupon Code + Gift Animation */}
              <div className="pt-1">
                {appliedCoupon ? (
                  <div className="animate-gift-pop bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                        <Gift className="w-5 h-5 animate-bounce" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-emerald-950 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                          Gift Unlocked! ₹{appliedCoupon.discount_inr} Extra Off
                        </p>
                        <p className="text-[11px] text-emerald-800">
                          Coupon <span className="font-mono font-semibold">{appliedCoupon.code}</span>{' '}
                          applied • Final Price: <strong>₹{appliedCoupon.final_price_inr}</strong>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                      }}
                      className="text-[11px] font-semibold text-emerald-800 hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-3" />
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="Have a coupon code? (e.g. MASTER10)"
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-300 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={couponLoading || !couponInput.trim()}
                        onClick={handleApplyCoupon}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-stone-50 text-xs font-semibold text-zinc-800 hover:bg-stone-100 disabled:opacity-50"
                      >
                        {couponLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Gift className="w-3.5 h-3.5 text-emerald-700" />
                        )}
                        Apply
                      </button>
                    </div>
                    {couponError && <p className="text-[11px] text-rose-700">{couponError}</p>}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-zinc-950 text-white font-semibold text-sm hover:bg-zinc-800 disabled:opacity-90 transition-colors shadow-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing Secure Checkout...
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-emerald-400" />
                    Pay ₹{effectivePrice} via Razorpay
                  </>
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
