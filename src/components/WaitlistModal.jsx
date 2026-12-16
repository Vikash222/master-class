import { useEffect, useState } from 'react';
import { X, CheckCircle2, Loader2 } from 'lucide-react';

export default function WaitlistModal({ workshop, onClose }) {
  const [form, setForm] = useState({
    name: '',
    gmail: '',
    whatsapp: '',
    college_year: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not join waitlist.');
      setJoined(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/90 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-stone-200 rounded-2xl shadow-xl max-w-md w-full p-6 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close waitlist modal"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-stone-100"
        >
          <X className="w-5 h-5" />
        </button>

        {joined ? (
          <div className="text-center py-4 space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-900 mx-auto" />
            <h3 className="text-lg font-bold text-zinc-950">You&apos;re on the Waitlist</h3>
            <p className="text-sm text-zinc-900">
              We&apos;ll notify you on WhatsApp or Gmail if a seat opens up or when the next batch is
              announced.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-5 py-2 rounded-xl bg-zinc-950 text-white text-sm font-semibold hover:bg-zinc-800"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <h2 className="text-xl font-bold text-zinc-950 pr-8">Batch Full — Join Waitlist</h2>
            <p className="text-sm text-zinc-900 mt-1 mb-4">{workshop.title}</p>

            {error && (
              <div className="mb-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm rounded-xl p-3">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
              <input
                type="email"
                required
                placeholder="Gmail ID"
                value={form.gmail}
                onChange={(e) => setForm({ ...form, gmail: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
              <input
                type="tel"
                required
                placeholder="WhatsApp Number"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
              <input
                type="text"
                required
                placeholder="College / Year"
                value={form.college_year}
                onChange={(e) => setForm({ ...form, college_year: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 text-white font-semibold text-sm hover:bg-zinc-800 disabled:opacity-90"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Join Waitlist
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
