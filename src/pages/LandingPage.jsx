import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Loader2,
  BookOpen,
  KeyRound,
  Lock,
  Info,
  HelpCircle,
  ChevronDown,
  Zap,
  Layers,
  Code2,
  Rocket,
  GraduationCap,
  Ticket,
  Gift,
  Mail,
  CalendarPlus,
  BellRing,
  Star,
  MessageSquarePlus,
  X
} from 'lucide-react';
import CountdownTimer from '../components/CountdownTimer.jsx';
import RegistrationModal from '../components/RegistrationModal.jsx';
import WaitlistModal from '../components/WaitlistModal.jsx';
import { formatISTDateTime } from '../utils/formatters.js';
import {
  buildGoogleCalendarUrl,
  buildWhatsAppReminderUrl,
  downloadIcsEvent
} from '../utils/calendar.js';

const OUTCOME_ICONS = [ShieldCheck, Code2, Layers, Rocket];

function getInitials(name = 'MH') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'MH'
  );
}

export default function LandingPage() {
  const [workshop, setWorkshop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showRegister, setShowRegister] = useState(false);
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [showPoster, setShowPoster] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [reminderMsg, setReminderMsg] = useState('');
  const [feedbackList, setFeedbackList] = useState([]);
  const [fbForm, setFbForm] = useState({ name: '', gmail: '', college_year: '', rating: 5, comment: '' });
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbStatus, setFbStatus] = useState('');

  const fetchWorkshop = useCallback(async () => {
    try {
      const res = await fetch('/api/workshop-public');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load workshop.');
      setWorkshop(data);
      if (data.poster_enabled && data.poster_url) {
        setShowPoster(true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkshop();
    fetch('/api/feedback')
      .then((r) => (r.ok ? r.json() : { feedback: [] }))
      .then((d) => setFeedbackList(d.feedback || []))
      .catch(() => {});
  }, [fetchWorkshop]);

  const handleBrowserReminder = async () => {
    if (!('Notification' in window)) {
      setReminderMsg('Browser notifications are not supported on this device. Use Google Calendar or .ics.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification(`Reminder Set: ${workshop.title}`, {
        body: `Scheduled for ${formatISTDateTime(workshop.session_start_time)}.`
      });
      setReminderMsg('Browser reminder enabled!');
    } else {
      setReminderMsg('Notification permission denied. Use Google Calendar or .ics.');
    }
    setTimeout(() => setReminderMsg(''), 4000);
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    setFbSubmitting(true);
    setFbStatus('');
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fbForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit feedback.');
      if (data.item) setFeedbackList((prev) => [data.item, ...prev]);
      setFbForm({ name: '', gmail: '', college_year: '', rating: 5, comment: '' });
      setFbStatus(
        data.email_sent
          ? 'Thank you! Feedback submitted and confirmation email sent.'
          : 'Thank you! Your feedback has been submitted.'
      );
    } catch (err) {
      setFbStatus(`Error: ${err.message}`);
    } finally {
      setFbSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-24 flex flex-col items-center justify-center text-zinc-500 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-900" />
        <p className="text-sm font-medium">Loading masterclass details...</p>
      </div>
    );
  }

  if (error || !workshop) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-rose-200 rounded-2xl p-6 text-rose-800 text-sm shadow-sm">
          {error || 'Workshop data unavailable.'}
        </div>
      </div>
    );
  }

  const seatsLeft = Math.max(0, workshop.max_seats - workshop.seats_booked);
  const isBatchFull = seatsLeft <= 0;
  const isRegistrationClosed = workshop.registration_open === false;
  const fillPercent = Math.min(100, Math.round((workshop.seats_booked / workshop.max_seats) * 100));
  const originalPrice = Number(workshop.original_price_inr) || 399;
  const hasDiscount = originalPrice > workshop.price_inr;
  const discountPercent = hasDiscount
    ? Math.round(((originalPrice - workshop.price_inr) / originalPrice) * 100)
    : 0;
  const outcomes = workshop.learning_outcomes || [];
  const perks = workshop.bonus_perks || [];
  const faqs = workshop.faqs || [];

  return (
    <div className="pb-24 lg:pb-12">
      {/* Top Promo Strip (CMS Controlled) */}
      {workshop.banner_text && (
        <div className="bg-zinc-950 text-stone-100 text-xs py-2 px-4">
          <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 text-center font-medium">
            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{workshop.banner_text}</span>
          </div>
        </div>
      )}

      {/* Local Preview Notice (only in local Vite dev without Supabase) */}
      {workshop.preview_mode && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-950 text-[11px] py-1.5 px-4">
          <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 text-center">
            <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>
              <strong>Local Dev Sandbox:</strong> Demo payment &amp; CMS edits save locally.
              Configure Supabase in <code>.env</code> before production deployment.
            </span>
          </div>
        </div>
      )}

      {/* Hero Band */}
      <section className="relative border-b border-stone-200 bg-paper-grid">
        <div className="absolute inset-0 bg-gradient-to-b from-stone-50/75 via-stone-50/55 to-white pointer-events-none" />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-stone-300 text-zinc-800 text-xs font-semibold shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-900 animate-pulse" />
                <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                {workshop.hero_badge ||
                  `Live ${workshop.session_duration_mins}-Minute Masterclass • Interactive Q&A`}
              </div>

              <div className="space-y-3">
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-zinc-950 tracking-tight leading-[1.14]">
                  {workshop.title}
                </h1>
                <p className="text-base sm:text-lg text-zinc-900 leading-relaxed">
                  {workshop.subtitle}
                </p>
              </div>

              {workshop.target_audience && (
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-xs font-medium text-zinc-700 shadow-sm">
                  <GraduationCap className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    <strong className="text-zinc-950">Built for:</strong> {workshop.target_audience}
                  </span>
                </div>
              )}

              {/* Quick Section Pills */}
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <a
                  href="#outcomes"
                  className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-zinc-700 hover:border-zinc-900 hover:text-zinc-950 transition-colors"
                >
                  What You&apos;ll Learn
                </a>
                <a
                  href="#curriculum"
                  className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-zinc-700 hover:border-zinc-900 hover:text-zinc-950 transition-colors"
                >
                  {workshop.session_duration_mins}-Min Timeline
                </a>
                <a
                  href="#faq"
                  className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-zinc-700 hover:border-zinc-900 hover:text-zinc-950 transition-colors"
                >
                  Student FAQs
                </a>
              </div>

              {/* 3-Tile Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white border border-stone-200 rounded-2xl p-3.5 shadow-sm flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-stone-100 text-zinc-900 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block">
                      Schedule
                    </span>
                    <span className="text-xs font-semibold text-zinc-900 leading-snug block mt-0.5">
                      {formatISTDateTime(workshop.session_start_time)}
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-stone-200 rounded-2xl p-3.5 shadow-sm flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-stone-100 text-zinc-900 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block">
                      Duration
                    </span>
                    <span className="text-xs font-semibold text-zinc-900 block mt-0.5">
                      {workshop.session_duration_mins} Mins Live
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-stone-200 rounded-2xl p-3.5 shadow-sm flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block">
                      Join Gate
                    </span>
                    <span className="text-xs font-semibold text-zinc-900 block mt-0.5">
                      Opens {workshop.early_join_buffer_mins}m Before
                    </span>
                  </div>
                </div>
              </div>

              {/* Host Spotlight Card */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 flex items-start gap-4 shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-zinc-950 text-white font-bold text-base flex items-center justify-center shrink-0 shadow-sm">
                  {getInitials(workshop.host_name)}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Hosted By
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Verified Instructor
                    </span>
                  </div>
                  <h3 className="font-bold text-zinc-950 text-base">{workshop.host_name}</h3>
                  <p className="text-xs font-semibold text-emerald-700">
                    {workshop.host_credentials}
                  </p>
                  <p className="text-sm text-zinc-900 pt-1 leading-relaxed">{workshop.host_bio}</p>
                </div>
              </div>
            </div>

            {/* Right Booking Card */}
            <div className="lg:col-span-5">
              <div className="bg-white border border-stone-300 rounded-2xl overflow-hidden shadow-lg shadow-zinc-950/5 sticky top-24">
                <div className="h-1.5 bg-zinc-950" />
                <div className="p-6 space-y-5">
                  <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-4">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                        Masterclass Pass
                      </span>
                      <div className="flex flex-wrap items-baseline gap-2 mt-1">
                        <span className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight">
                          ₹{workshop.price_inr}
                        </span>
                        {hasDiscount && (
                          <>
                            <span className="text-base sm:text-lg font-medium text-zinc-400 line-through">
                              ₹{originalPrice}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-900 text-white">
                              {discountPercent}% OFF
                            </span>
                          </>
                        )}
                      </div>
                      <span className="text-xs text-zinc-500 font-medium block mt-0.5">
                        {hasDiscount
                          ? `Limited-time discount (Save ₹${originalPrice - workshop.price_inr})`
                          : 'one-time pass'}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${isBatchFull
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      {isBatchFull
                        ? 'Batch Full'
                        : `Seats Left: ${seatsLeft} / ${workshop.max_seats}`}
                    </span>
                  </div>

                  {/* Seat Capacity Bar */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-zinc-900">Batch Capacity</span>
                      <span className="font-semibold text-zinc-900">{fillPercent}% filled</span>
                    </div>
                    <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${isBatchFull ? 'bg-rose-500' : 'bg-emerald-900'
                          }`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                    <p className="text-xs text-zinc-500 mt-1.5">
                      {workshop.seats_booked} of {workshop.max_seats} seats claimed
                    </p>
                  </div>

                  <CountdownTimer targetIso={workshop.session_start_time} />

                  {/* Event Calendar & Reminder Options */}
                  <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                      <BellRing className="w-3.5 h-3.5 text-emerald-700" />
                      Add to Calendar &amp; Reminders
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <a
                        href={buildGoogleCalendarUrl({
                          title: workshop.title,
                          startIso: workshop.session_start_time,
                          durationMins: workshop.session_duration_mins,
                          joinUrl: `${window.location.origin}/join`
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-zinc-800 hover:bg-stone-100"
                      >
                        <CalendarPlus className="w-3.5 h-3.5 text-emerald-700" />
                        Google Calendar
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          downloadIcsEvent({
                            title: workshop.title,
                            startIso: workshop.session_start_time,
                            durationMins: workshop.session_duration_mins,
                            joinUrl: `${window.location.origin}/join`
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-zinc-800 hover:bg-stone-100"
                      >
                        .ics Alert
                      </button>
                      <a
                        href={buildWhatsAppReminderUrl({
                          title: workshop.title,
                          timeIST: formatISTDateTime(workshop.session_start_time),
                          joinUrl: `${window.location.origin}/join`
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-zinc-800 hover:bg-stone-100"
                      >
                        WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={handleBrowserReminder}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-zinc-800 hover:bg-stone-100"
                      >
                        Notify Me
                      </button>
                    </div>
                    {reminderMsg && (
                      <p className="text-[11px] font-medium text-emerald-700">{reminderMsg}</p>
                    )}
                  </div>

                  {isRegistrationClosed ? (
                    <div className="w-full px-5 py-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 font-semibold text-sm text-center">
                      Registrations Closed by Host
                    </div>
                  ) : isBatchFull ? (
                    <button
                      type="button"
                      onClick={() => setShowWaitlist(true)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-zinc-950 text-white font-semibold text-sm hover:bg-zinc-800 transition-colors shadow-sm"
                    >
                      Batch Full — Join Waitlist
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowRegister(true)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-zinc-950 text-white font-semibold text-sm hover:bg-zinc-800 transition-all shadow-md"
                    >
                      Reserve Seat — ₹{workshop.price_inr}
                      <ArrowRight className="w-4 h-4 text-emerald-400" />
                    </button>
                  )}

                  {/* Instant Digital Pass Preview Strip */}
                  <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-900 text-white flex items-center justify-center shrink-0">
                      <Ticket className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900">
                        Instant Verified Pass ID
                      </p>
                      <p className="text-[11px] text-zinc-900 truncate">
                        Format: <span className="font-mono font-semibold">PASS-2026-XXXXXX</span> •
                        Single-Device Protected
                      </p>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-stone-100 text-center">
                    <Link
                      to="/join"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-zinc-950 underline underline-offset-4"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
                      Already have a Pass ID? Open Join Gate
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* What You Will Master (CMS Learning Outcomes) */}
      {outcomes.length > 0 && (
        <section id="outcomes" className="max-w-5xl mx-auto px-4 sm:px-6 pt-10">
          <div className="mb-5">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Key Takeaways
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 mt-0.5">
              What You Will Master in {workshop.session_duration_mins} Minutes
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {outcomes.map((item, idx) => {
              const Icon = OUTCOME_ICONS[idx % OUTCOME_ICONS.length];
              return (
                <div
                  key={idx}
                  className="bg-white border border-stone-200 hover:border-zinc-400 rounded-2xl p-5 shadow-sm transition-colors flex items-start gap-4"
                >
                  <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 text-zinc-900 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-emerald-700" />
                  </div>
                  <div>
                    <h3 className="font-bold text-zinc-950 text-sm sm:text-base">{item.title}</h3>
                    <p className="text-sm text-zinc-900 mt-1 leading-relaxed">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Curriculum Timeline, Bonus Perks & Entry Rules */}
      <section id="curriculum" className="max-w-5xl mx-auto px-4 sm:px-6 pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2.5 mb-6">
              <div className="w-9 h-9 rounded-xl bg-stone-100 text-zinc-900 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-zinc-950">
                  {workshop.session_duration_mins}-Minute Curriculum Breakdown
                </h2>
                <p className="text-xs text-zinc-500">Step-by-step live implementation flow</p>
              </div>
            </div>

            <div className="relative pl-6 border-l-2 border-stone-200 space-y-5">
              {(workshop.curriculum_modules || []).map((mod, idx) => (
                <div key={idx} className="relative">
                  <span className="absolute -left-[33px] top-1 w-6 h-6 rounded-full bg-zinc-950 text-white text-xs font-bold flex items-center justify-center ring-4 ring-white shadow-sm">
                    {idx + 1}
                  </span>
                  <div className="p-4 rounded-xl bg-stone-50/70 border border-stone-200 hover:border-zinc-400 transition-colors">
                    <span className="inline-block font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-white text-emerald-800 border border-emerald-200 mb-2">
                      {mod.time}
                    </span>
                    <h3 className="font-semibold text-zinc-950 text-sm">{mod.title}</h3>
                    <p className="text-sm text-zinc-900 mt-1 leading-relaxed">{mod.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* Included With Pass (CMS Bonus Perks) */}
            {perks.length > 0 && (
              <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center gap-2.5 mb-4">
                  <div className="w-9 h-9 rounded-xl bg-emerald-900 text-white flex items-center justify-center">
                    <Gift className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-zinc-950">Included With Your Pass</h2>
                    <p className="text-xs text-emerald-800">
                      Everything unlocked at ₹{workshop.price_inr}
                    </p>
                  </div>
                </div>
                <ul className="space-y-2.5">
                  {perks.map((perk, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-zinc-800 bg-white border border-emerald-100 rounded-xl p-3"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-900 shrink-0 mt-0.5" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Access & Entry Rules */}
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 rounded-xl bg-stone-100 text-zinc-900 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-zinc-950">Access &amp; Entry Rules</h2>
                  <p className="text-xs text-zinc-500">Strict anti-piracy admission protocol</p>
                </div>
              </div>

              <ul className="space-y-2.5">
                {(workshop.entry_rules || []).map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm text-zinc-700 bg-stone-50 border border-stone-100 rounded-xl p-3"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-900 shrink-0 mt-0.5" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-zinc-950 text-white rounded-2xl p-5 shadow-sm space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                How Joining Works
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white/10 rounded-xl p-2.5">
                  <span className="text-xs font-bold block text-white">1. Register</span>
                  <span className="text-[11px] text-zinc-300">Pay via Razorpay</span>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5">
                  <span className="text-xs font-bold block text-white">2. Pass ID</span>
                  <span className="text-[11px] text-zinc-300">Instant ticket</span>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5">
                  <span className="text-xs font-bold block text-white">3. Unlock</span>
                  <span className="text-[11px] text-zinc-300">Time + Device lock</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions (CMS Controlled) */}
      {faqs.length > 0 && (
        <section id="faq" className="max-w-5xl mx-auto px-4 sm:px-6 pt-10">
          <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-stone-100 text-zinc-900 flex items-center justify-center">
                <HelpCircle className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-zinc-950">Frequently Asked Questions</h2>
                <p className="text-xs text-zinc-500">
                  Access, pass recovery &amp; live session details
                </p>
              </div>
            </div>

            <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx} className="bg-white">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-stone-50 transition-colors"
                    >
                      <span className="text-sm font-semibold text-zinc-900">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-zinc-900 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''
                          }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-sm text-zinc-900 leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Student Feedback & Reviews */}
      <section id="feedback" className="max-w-5xl mx-auto px-4 sm:px-6 pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-stone-100 text-zinc-900 flex items-center justify-center">
                <MessageSquarePlus className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-zinc-950">Share Your Feedback</h2>
                <p className="text-xs text-zinc-500">Rate the masterclass &amp; leave a review</p>
              </div>
            </div>

            {fbStatus && (
              <div
                className={`text-xs rounded-xl p-3 border ${
                  fbStatus.startsWith('Error:')
                    ? 'bg-rose-50 text-rose-900 border-rose-200'
                    : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                }`}
              >
                {fbStatus}
              </div>
            )}

            <form onSubmit={handleSubmitFeedback} className="space-y-3">
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFbForm({ ...fbForm, rating: star })}
                    className="p-1 rounded-lg hover:bg-stone-100"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= fbForm.rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-semibold text-zinc-600 ml-1">
                  {fbForm.rating} / 5
                </span>
              </div>

              <input
                type="text"
                required
                placeholder="Your Name *"
                value={fbForm.name}
                onChange={(e) => setFbForm({ ...fbForm, name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="email"
                  placeholder="Gmail (for auto-reply)"
                  value={fbForm.gmail}
                  onChange={(e) => setFbForm({ ...fbForm, gmail: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                <input
                  type="text"
                  placeholder="College / Year"
                  value={fbForm.college_year}
                  onChange={(e) => setFbForm({ ...fbForm, college_year: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <textarea
                rows={3}
                required
                placeholder="What did you like or learn from this session? *"
                value={fbForm.comment}
                onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
              <button
                type="submit"
                disabled={fbSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-950 text-white text-sm font-semibold hover:bg-zinc-800 disabled:opacity-60"
              >
                {fbSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Submit Feedback
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-zinc-950">
              Student Reviews ({feedbackList.length})
            </h2>
            {feedbackList.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 text-center">
                No feedback yet. Be the first student to leave a review!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {feedbackList.map((fb) => (
                  <div
                    key={fb.id}
                    className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-zinc-950">{fb.name}</span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        {fb.rating}
                      </span>
                    </div>
                    {fb.college_year && (
                      <p className="text-[11px] text-zinc-500">{fb.college_year}</p>
                    )}
                    <p className="text-xs text-zinc-700 leading-relaxed">{fb.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-4 sm:px-6 pt-10">
        <div className="border-t border-stone-200 pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>Masterclass Portal • Single-Device &amp; Time-Gated Google Meet Access</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {workshop.support_contact && (
              <span className="inline-flex items-center gap-1.5 text-zinc-900">
                <Mail className="w-3.5 h-3.5 text-emerald-700" />
                Support: <strong className="text-zinc-900">{workshop.support_contact}</strong>
              </span>
            )}
            <Link to="/join" className="font-semibold text-zinc-900 hover:underline">
              Join Gate
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom CTA */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-stone-200 px-4 py-3 flex items-center justify-between gap-3 shadow-lg">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-zinc-950">₹{workshop.price_inr}</span>
            {hasDiscount && (
              <span className="text-xs text-zinc-400 line-through">₹{originalPrice}</span>
            )}
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 block">
            {isBatchFull ? 'Batch Full' : `${seatsLeft} seats left`}
          </span>
        </div>
        {isRegistrationClosed ? (
          <span className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            Registrations Closed
          </span>
        ) : isBatchFull ? (
          <button
            type="button"
            onClick={() => setShowWaitlist(true)}
            className="px-5 py-2.5 rounded-xl bg-zinc-950 text-white text-sm font-semibold"
          >
            Join Waitlist
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowRegister(true)}
            className="px-5 py-2.5 rounded-xl bg-zinc-950 text-white text-sm font-semibold shadow-sm hover:bg-zinc-800"
          >
            Reserve Seat — ₹{workshop.price_inr}
          </button>
        )}
      </div>

      {showRegister && (
        <RegistrationModal
          workshop={workshop}
          onClose={() => setShowRegister(false)}
          onSuccess={fetchWorkshop}
        />
      )}

      {showWaitlist && (
        <WaitlistModal workshop={workshop} onClose={() => setShowWaitlist(false)} />
      )}

      {/* Startup Big Poster Popup (CMS Controlled) */}
      {showPoster && workshop.poster_enabled && workshop.poster_url && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowPoster(false)}
        >
          <div
            className="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-stone-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowPoster(false)}
              aria-label="Close poster"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-zinc-950/80 text-white flex items-center justify-center hover:bg-zinc-950 shadow-md"
            >
              <X className="w-5 h-5" />
            </button>

            {workshop.poster_link ? (
              <a
                href={workshop.poster_link}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                <img
                  src={workshop.poster_url}
                  alt={workshop.title}
                  className="w-full max-h-[82vh] object-contain bg-zinc-950"
                />
              </a>
            ) : (
              <img
                src={workshop.poster_url}
                alt={workshop.title}
                className="w-full max-h-[82vh] object-contain bg-zinc-950 cursor-pointer"
                onClick={() => {
                  setShowPoster(false);
                  if (!isRegistrationClosed && !isBatchFull) setShowRegister(true);
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
