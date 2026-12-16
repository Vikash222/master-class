import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  KeyRound,
  ShieldCheck,
  Clock,
  ShieldAlert,
  XCircle,
  ExternalLink,
  Loader2,
  Mail,
  Laptop,
  LifeBuoy,
  Copy,
  Check,
  ChevronDown
} from 'lucide-react';
import { getDeviceFingerprint } from '../utils/fingerprint.js';
import CountdownTimer from '../components/CountdownTimer.jsx';

function isSafeHttps(url) {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export default function JoinGatePage() {
  const [searchParams] = useSearchParams();
  const [passId, setPassId] = useState(() => searchParams.get('pass') || '');
  const [gmail, setGmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  // Lost Pass Recovery state
  const [showRecover, setShowRecover] = useState(false);
  const [recoverGmail, setRecoverGmail] = useState('');
  const [recoverPaymentId, setRecoverPaymentId] = useState('');
  const [recovering, setRecovering] = useState(false);
  const [recoverError, setRecoverError] = useState('');
  const [recoveredPass, setRecoveredPass] = useState(null);
  const [copiedRecovered, setCopiedRecovered] = useState(false);

  useEffect(() => {
    const paramPass = searchParams.get('pass');
    if (paramPass) setPassId(paramPass.toUpperCase());
  }, [searchParams]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);

    try {
      const deviceFingerprint = await getDeviceFingerprint();
      const res = await fetch('/api/unlock-meet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pass_id: passId.trim(),
          gmail: gmail.trim(),
          device_fingerprint: deviceFingerprint
        })
      });

      const data = await res.json();

      if (res.ok && data.authorized && isSafeHttps(data.meetUrl)) {
        setStatus({ type: 'AUTHORIZED', data });
      } else if (data.code === 'TOO_EARLY') {
        setStatus({ type: 'TOO_EARLY', data });
      } else if (data.code === 'DEVICE_BLOCKED') {
        setStatus({ type: 'DEVICE_BLOCKED', data });
      } else if (data.code === 'SESSION_ENDED') {
        setStatus({ type: 'ENDED', data });
      } else {
        setStatus({ type: 'INVALID', data });
      }
    } catch {
      setStatus({
        type: 'INVALID',
        data: { error: 'Network error while verifying pass. Please try again.' }
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverPass = async (e) => {
    e.preventDefault();
    setRecovering(true);
    setRecoverError('');
    setRecoveredPass(null);

    try {
      const res = await fetch('/api/recover-pass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gmail: recoverGmail.trim(),
          razorpay_payment_id: recoverPaymentId.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.found) {
        setRecoverError(data.error || 'Could not locate a matching pass.');
        return;
      }

      setRecoveredPass(data);
      setPassId(data.pass_id);
      setGmail(data.gmail);
    } catch {
      setRecoverError('Network error while recovering pass.');
    } finally {
      setRecovering(false);
    }
  };

  const copyRecoveredId = async () => {
    if (!recoveredPass?.pass_id) return;
    try {
      await navigator.clipboard.writeText(recoveredPass.pass_id);
      setCopiedRecovered(true);
      setTimeout(() => setCopiedRecovered(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="bg-paper-grid min-h-[calc(100vh-4rem)] py-10 px-4">
      <div className="max-w-lg mx-auto space-y-4">
        {/* 3-Check Security Strip */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-white border border-stone-200 rounded-xl py-2.5 px-2 shadow-sm">
            <KeyRound className="w-4 h-4 text-zinc-900 mx-auto mb-1" />
            <span className="text-[11px] font-semibold text-zinc-700 block">1. Paid Pass ID</span>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl py-2.5 px-2 shadow-sm">
            <Mail className="w-4 h-4 text-zinc-900 mx-auto mb-1" />
            <span className="text-[11px] font-semibold text-zinc-700 block">2. Gmail Match</span>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl py-2.5 px-2 shadow-sm">
            <Laptop className="w-4 h-4 text-emerald-700 mx-auto mb-1" />
            <span className="text-[11px] font-semibold text-zinc-700 block">3. Device Lock</span>
          </div>
        </div>

        <div className="bg-white border border-stone-300 rounded-2xl overflow-hidden shadow-lg shadow-zinc-950/5">
          <div className="h-1.5 bg-zinc-950" />
          <div className="p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-zinc-950 text-white flex items-center justify-center mx-auto shadow-sm">
                <KeyRound className="w-6 h-6 text-emerald-400" />
              </div>
              <h1 className="text-2xl font-bold text-zinc-950">Student Join Gate</h1>
              <p className="text-sm text-zinc-900">
                Enter your verified Pass ID and registered Gmail to unlock the live Google Meet
                room.
              </p>
            </div>

            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Pass ID
                </label>
                <input
                  type="text"
                  required
                  value={passId}
                  onChange={(e) => setPassId(e.target.value.toUpperCase())}
                  placeholder="PASS-2026-XXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Registered Gmail ID
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={gmail}
                    onChange={(e) => setGmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-zinc-950 text-white font-semibold text-sm hover:bg-zinc-800 disabled:opacity-90 transition-colors shadow-sm"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying Pass &amp; Device...
                  </>
                ) : (
                  'Verify & Unlock Meet Link'
                )}
              </button>
            </form>

            {/* Status States */}
            {status?.type === 'AUTHORIZED' && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-6 h-6 text-emerald-900 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-emerald-950 text-base">
                      Verified — Welcome, {status.data.attendeeName}
                    </h3>
                    <p className="text-xs text-emerald-900 mt-0.5 leading-relaxed">
                      Your pass and device are verified for{' '}
                      <strong>{status.data.sessionTitle}</strong>. Sign in to Google Meet using{' '}
                      <strong>{gmail.trim()}</strong>.
                    </p>
                  </div>
                </div>
                <a
                  href={status.data.meetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-900 text-white font-semibold text-sm hover:bg-emerald-700 transition-colors shadow-sm"
                >
                  Launch Google Meet Now
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            )}

            {status?.type === 'TOO_EARLY' && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <Clock className="w-6 h-6 text-amber-900 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-amber-950 text-sm">
                      Too Early — Gate Not Open Yet
                    </h3>
                    <p className="text-xs text-amber-900 mt-1">{status.data.error}</p>
                  </div>
                </div>
                {status.data.opens_at && (
                  <CountdownTimer targetIso={status.data.opens_at} label="Gate Opens In" />
                )}
              </div>
            )}

            {status?.type === 'DEVICE_BLOCKED' && (
              <div className="bg-rose-50 text-rose-950 border border-rose-200 rounded-2xl p-5 flex items-start gap-3">
                <ShieldAlert className="w-6 h-6 text-rose-900 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-rose-950 text-sm">Device Blocked</h3>
                  <p className="text-xs text-rose-900 mt-1 leading-relaxed">{status.data.error}</p>
                </div>
              </div>
            )}

            {(status?.type === 'INVALID' || status?.type === 'ENDED') && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-start gap-3">
                <XCircle className="w-6 h-6 text-rose-900 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-rose-950 text-sm">
                    {status.type === 'ENDED' ? 'Session Concluded' : 'Invalid or Unpaid Pass'}
                  </h3>
                  <p className="text-xs text-rose-900 mt-1 leading-relaxed">{status.data.error}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Self-Serve Pass Recovery */}
        <div className="bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRecover((v) => !v)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-stone-50 transition-colors"
          >
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800">
              <LifeBuoy className="w-4 h-4 text-emerald-700" />
              Lost your Pass ID? Recover it with your Razorpay Payment ID
            </span>
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 transition-transform ${showRecover ? 'rotate-180' : ''
                }`}
            />
          </button>

          {showRecover && (
            <div className="px-5 pb-5 pt-2 border-t border-stone-100 space-y-3">
              {recoverError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-900 text-xs rounded-xl p-3">
                  {recoverError}
                </div>
              )}

              {recoveredPass && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      Recovered &amp; Auto-Filled
                    </p>
                    <p className="font-mono text-sm font-bold text-zinc-950 mt-0.5">
                      {recoveredPass.pass_id}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyRecoveredId}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    {copiedRecovered ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedRecovered ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}

              <form onSubmit={handleRecoverPass} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="email"
                    required
                    value={recoverGmail}
                    onChange={(e) => setRecoverGmail(e.target.value)}
                    placeholder="Registered Gmail ID"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                  <input
                    type="text"
                    required
                    value={recoverPaymentId}
                    onChange={(e) => setRecoverPaymentId(e.target.value)}
                    placeholder="Razorpay ID (pay_...)"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={recovering}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-90"
                >
                  {recovering && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Recover Pass ID
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
