import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Copy, Check, Printer, ExternalLink, Shield, Ticket, CalendarPlus, BellRing } from 'lucide-react';
import {
  buildGoogleCalendarUrl,
  buildWhatsAppReminderUrl,
  downloadIcsEvent
} from '../utils/calendar.js';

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

  const joinPath = `/join?pass=${encodeURIComponent(passData.pass_id)}`;
  const fullJoinUrl = `${window.location.origin}${joinPath}`;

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
    <div className="space-y-5">
      <div className="flex items-center gap-3 text-emerald-950 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
        <CheckCircle2 className="w-6 h-6 shrink-0 text-emerald-900" />
        <div>
          <p className="font-semibold text-sm">Seat Confirmed &amp; Payment Verified</p>
          <p className="text-xs text-emerald-800">
            {passData.email_sent
              ? `Confirmation email sent to ${passData.gmail}. Save your Pass ID below.`
              : 'Save your Pass ID below. You will need it at the Join Gate.'}
          </p>
        </div>
      </div>

      {/* Printable Boarding-Pass Style Card */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-md">
        <div className="bg-zinc-950 px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
              <Shield className="w-3 h-3" /> Verified Digital Pass
            </span>
            <Ticket className="w-5 h-5 text-zinc-400" />
          </div>
          <h3 className="font-bold text-base mt-2.5 leading-snug">{sessionTitle}</h3>
          <p className="text-xs text-zinc-400 mt-0.5">{sessionTimeIST}</p>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Your Pass ID
              </p>
              <p className="font-mono text-xl font-bold text-zinc-950 tracking-wide mt-0.5">
                {passData.pass_id}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText(passData.pass_id, setCopiedPass)}
              className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-zinc-800 hover:bg-stone-100 shadow-sm"
            >
              {copiedPass ? (
                <Check className="w-3.5 h-3.5 text-emerald-900" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedPass ? 'Copied' : 'Copy ID'}
            </button>
          </div>

          <div className="border-t border-dashed border-stone-200 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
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

      <div className="no-print flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => copyText(fullJoinUrl, setCopiedLink)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-sm font-medium text-zinc-700 hover:bg-stone-50"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-900" /> : <Copy className="w-4 h-4" />}
            {copiedLink ? 'Join Link Copied' : 'Copy Join Link'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-sm font-medium text-zinc-700 hover:bg-stone-50"
          >
            <Printer className="w-4 h-4" />
            Print Pass
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-zinc-900 hover:bg-stone-100"
            >
              Close
            </button>
          )}
          <Link
            to={joinPath}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 text-white text-sm font-semibold hover:bg-zinc-800 shadow-sm"
          >
            Go to Join Gate
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
