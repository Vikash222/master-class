import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Check,
  Printer,
  ExternalLink,
  Shield,
  Ticket,
  CalendarPlus,
  BellRing,
  Download
} from 'lucide-react';
import {
  buildGoogleCalendarUrl,
  buildWhatsAppReminderUrl,
  downloadIcsEvent
} from '../utils/calendar.js';

function triggerSlipDownload({ passData, sessionTitle, sessionTimeIST, fullJoinUrl }) {
  const esc = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Pass Slip - ${esc(passData.pass_id)}</title>
<style>
  body{font-family:Inter,Arial,sans-serif;background:#fafaf9;color:#18181b;padding:24px;margin:0}
  .card{max-width:520px;margin:0 auto;background:#fff;border:1px solid #d6d3d1;border-radius:16px;overflow:hidden}
  .hdr{background:#09090b;color:#fff;padding:20px 24px}
  .badge{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#34d399}
  .body{padding:22px 24px}
  .pass{background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:14px 16px;margin-bottom:16px}
  .mono{font-family:monospace;font-size:22px;font-weight:700;margin:4px 0 0}
  .row{margin-bottom:10px;font-size:14px}
  .lbl{font-size:11px;color:#71717a;display:block}
  .btn{display:inline-block;margin-top:12px;background:#09090b;color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600;font-size:13px}
</style>
</head>
<body>
  <div class="card">
    <div class="hdr">
      <span class="badge">Verified Masterclass Pass Slip</span>
      <h2 style="margin:8px 0 4px;font-size:18px">${esc(sessionTitle)}</h2>
      <p style="margin:0;font-size:12px;color:#a1a1aa">${esc(sessionTimeIST)}</p>
    </div>
    <div class="body">
      <div class="pass">
        <span class="lbl" style="color:#047857;font-weight:700">YOUR PASS ID</span>
        <p class="mono">${esc(passData.pass_id)}</p>
      </div>
      <div class="row"><span class="lbl">Attendee Name</span><strong>${esc(passData.name)}</strong></div>
      <div class="row"><span class="lbl">Admit Gmail ID</span><strong>${esc(passData.gmail)}</strong></div>
      ${passData.razorpay_payment_id ? `<div class="row"><span class="lbl">Payment Receipt ID</span><strong style="font-family:monospace;font-size:12px">${esc(passData.razorpay_payment_id)}</strong></div>` : ''}
      <div class="row" style="font-size:12px;color:#52525b;margin-top:12px">
        Your pass locks to your first browser/device on entry. Join using <strong>${esc(passData.gmail)}</strong> only.
      </div>
      <a class="btn" href="${esc(fullJoinUrl)}">Open Student Join Gate</a>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Masterclass-Pass-${passData.pass_id}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function DigitalPassCard({
  passData,
  sessionTitle,
  sessionTimeIST,
  sessionStartIso,
  sessionDurationMins,
  onClose
}) {
  const [copiedPass, setCopiedPass] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const autoDownloadedRef = useRef(false);

  const joinPath = `/join?pass=${encodeURIComponent(passData.pass_id)}`;
  const fullJoinUrl = `${window.location.origin}${joinPath}`;

  useEffect(() => {
    if (autoDownloadedRef.current || !passData?.pass_id) return;
    autoDownloadedRef.current = true;
    const timer = setTimeout(() => {
      triggerSlipDownload({ passData, sessionTitle, sessionTimeIST, fullJoinUrl });
    }, 350);
    return () => clearTimeout(timer);
  }, [passData, sessionTitle, sessionTimeIST, fullJoinUrl]);

  const copyText = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-emerald-950 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
        <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
        <div className="min-w-0">
          <p className="font-semibold text-sm">Seat Confirmed &amp; Slip Downloaded</p>
          <p className="text-xs text-emerald-800">
            {passData.email_sent
              ? `Confirmation email sent to ${passData.gmail}. Save your Pass ID below.`
              : 'Your pass slip has been downloaded. Save your Pass ID below.'}
          </p>
        </div>
      </div>

      {/* Printable Boarding-Pass Style Card */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-md">
        <div className="bg-zinc-950 px-4 sm:px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
              <Shield className="w-3 h-3" /> Verified Digital Pass
            </span>
            <Ticket className="w-5 h-5 text-zinc-400" />
          </div>
          <h3 className="font-bold text-base mt-2.5 leading-snug">{sessionTitle}</h3>
          <p className="text-xs text-zinc-400 mt-0.5">{sessionTimeIST}</p>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Your Pass ID
              </p>
              <p className="font-mono text-lg sm:text-xl font-bold text-zinc-950 tracking-wide mt-0.5 break-all">
                {passData.pass_id}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText(passData.pass_id, setCopiedPass)}
              className="no-print shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-zinc-800 hover:bg-stone-100 shadow-sm"
            >
              {copiedPass ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedPass ? 'Copied' : 'Copy ID'}
            </button>
          </div>

          <div className="border-t border-dashed border-stone-200 pt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-xs text-zinc-500 block">Attendee Name</span>
              <span className="font-semibold text-zinc-950">{passData.name}</span>
            </div>
            <div>
              <span className="text-xs text-zinc-500 block">Admit Gmail ID</span>
              <span className="font-semibold text-zinc-950 break-all">{passData.gmail}</span>
            </div>
            {passData.razorpay_payment_id && (
              <div className="sm:col-span-2">
                <span className="text-xs text-zinc-500 block">
                  Payment Receipt ID (save for pass recovery)
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-700 break-all">
                  {passData.razorpay_payment_id}
                </span>
              </div>
            )}
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950">
            Your pass locks to your first browser/device on entry. Join using{' '}
            <strong className="font-semibold">{passData.gmail}</strong> only.
          </div>

          {sessionStartIso && (
            <div className="no-print bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <BellRing className="w-3.5 h-3.5 text-emerald-700" />
                Save Event &amp; Set Reminder
              </span>
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildGoogleCalendarUrl({
                    title: sessionTitle,
                    startIso: sessionStartIso,
                    durationMins: sessionDurationMins,
                    joinUrl: fullJoinUrl,
                    passId: passData.pass_id
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-zinc-800 hover:bg-stone-100"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-emerald-700" />
                  Google Calendar
                </a>
                <button
                  type="button"
                  onClick={() =>
                    downloadIcsEvent({
                      title: sessionTitle,
                      startIso: sessionStartIso,
                      durationMins: sessionDurationMins,
                      joinUrl: fullJoinUrl,
                      passId: passData.pass_id
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-zinc-800 hover:bg-stone-100"
                >
                  Download .ics
                </button>
                <a
                  href={buildWhatsAppReminderUrl({
                    title: sessionTitle,
                    timeIST: sessionTimeIST,
                    joinUrl: fullJoinUrl,
                    passId: passData.pass_id
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-zinc-800 hover:bg-stone-100"
                >
                  WhatsApp Reminder
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerSlipDownload({ passData, sessionTitle, sessionTimeIST, fullJoinUrl })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs sm:text-sm font-medium text-zinc-700 hover:bg-stone-50"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            Download Slip
          </button>
          <button
            type="button"
            onClick={() => copyText(fullJoinUrl, setCopiedLink)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs sm:text-sm font-medium text-zinc-700 hover:bg-stone-50"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copiedLink ? 'Copied' : 'Copy Link'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs sm:text-sm font-medium text-zinc-700 hover:bg-stone-50"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>

        <div className="flex items-center justify-end gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-zinc-600 hover:bg-stone-100"
            >
              Close
            </button>
          )}
          <Link
            to={joinPath}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-950 text-white text-sm font-semibold hover:bg-zinc-800 shadow-sm"
          >
            Go to Join Gate
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
