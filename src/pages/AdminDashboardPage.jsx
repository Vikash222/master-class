import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Lock,
  LogOut,
  Save,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  RotateCcw,
  Search,
  Eye,
  EyeOff,
  ShieldCheck,
  Radio,
  Users,
  Settings,
  Loader2,
  CreditCard,
  ListChecks
} from 'lucide-react';
import { formatISTDateTime, fromISTInputValue, toISTInputValue } from '../utils/formatters.js';

function downloadCsv(filename, headers, rows) {
  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function AdminDashboardPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState('attendees');
  const [config, setConfig] = useState(null);
  const [envPayment, setEnvPayment] = useState(null);
  const [attendees, setAttendees] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [waitlistCount, setWaitlistCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [waitlistSearch, setWaitlistSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [showMeetUrl, setShowMeetUrl] = useState(false);
  const [copiedWhitelist, setCopiedWhitelist] = useState(false);
  const [copiedWaitlist, setCopiedWaitlist] = useState(false);
  const [resettingId, setResettingId] = useState(null);
  const [togglingStatusId, setTogglingStatusId] = useState(null);
  const [deletingFeedbackId, setDeletingFeedbackId] = useState(null);

  const loadDashboardData = useCallback(async () => {
    const [cfgRes, attRes] = await Promise.all([
      fetch('/api/admin/config'),
      fetch('/api/admin/attendees')
    ]);

    if (cfgRes.status === 401 || attRes.status === 401) {
      setAuthenticated(false);
      return;
    }

    const cfgJson = await cfgRes.json();
    const attJson = await attRes.json();
    if (cfgRes.ok) {
      setConfig(cfgJson.config);
      setEnvPayment(cfgJson.env_payment);
    }
    if (attRes.ok) {
      setAttendees(attJson.attendees || []);
      setWaitlist(attJson.waitlist || []);
      setFeedback(attJson.feedback || []);
      setWaitlistCount(attJson.waitlist_count || 0);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/admin/me');
        if (res.ok) {
          setAuthenticated(true);
          await loadDashboardData();
        }
      } finally {
        setAuthChecked(true);
      }
    })();
  }, [loadDashboardData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_id: adminId, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Authentication failed.');
        return;
      }
      setPassword('');
      setAuthenticated(true);
      await loadDashboardData();
    } catch {
      setLoginError('Network error during sign-in.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
    setConfig(null);
    setAttendees([]);
    setWaitlist([]);
  };

  const saveConfig = async (overridePayload = null) => {
    if (!config) return;
    setSaving(true);
    setSaveMessage('');
    try {
      const rawPayload = overridePayload || config;
      const payload = {
        ...rawPayload,
        entry_rules: (rawPayload.entry_rules || []).map((r) => String(r).trim()).filter(Boolean),
        bonus_perks: (rawPayload.bonus_perks || []).map((p) => String(p).trim()).filter(Boolean)
      };
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save.');
      setConfig(data.config);
      setSaveMessage('Saved successfully.');
      setTimeout(() => setSaveMessage(''), 3000);
    } catch (err) {
      setSaveMessage(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleForceGate = async () => {
    if (!config) return;
    await saveConfig({ ...config, force_open_gate: !config.force_open_gate });
  };

  const handleToggleRegistration = async () => {
    if (!config) return;
    const isCurrentlyOpen = config.registration_open !== false;
    await saveConfig({ ...config, registration_open: !isCurrentlyOpen });
  };

  const handleResetDevice = async (attendeeId) => {
    setResettingId(attendeeId);
    try {
      const res = await fetch('/api/admin/reset-device', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attendee_id: attendeeId })
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (res.ok) {
        setAttendees((prev) =>
          prev.map((a) => (a.id === attendeeId ? { ...a, device_hash: null } : a))
        );
      }
    } finally {
      setResettingId(null);
    }
  };

  const paidAttendees = useMemo(
    () => attendees.filter((a) => a.payment_status === 'PAID'),
    [attendees]
  );

  const totalRevenueInr = useMemo(
    () => paidAttendees.reduce((sum, a) => sum + (Number(a.amount_paid_inr) || 0), 0),
    [paidAttendees]
  );

  const filteredAttendees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return attendees;
    return attendees.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.gmail.toLowerCase().includes(q) ||
        a.pass_id.toLowerCase().includes(q) ||
        a.whatsapp.toLowerCase().includes(q) ||
        a.razorpay_payment_id.toLowerCase().includes(q)
    );
  }, [attendees, searchQuery]);

  const filteredWaitlist = useMemo(() => {
    const q = waitlistSearch.trim().toLowerCase();
    if (!q) return waitlist;
    return waitlist.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.gmail.toLowerCase().includes(q) ||
        w.whatsapp.toLowerCase().includes(q) ||
        w.college_year.toLowerCase().includes(q)
    );
  }, [waitlist, waitlistSearch]);

  const copyPaidWhitelist = async () => {
    const emails = paidAttendees.map((a) => a.gmail).join(', ');
    if (!emails) return;
    await navigator.clipboard.writeText(emails);
    setCopiedWhitelist(true);
    setTimeout(() => setCopiedWhitelist(false), 2500);
  };

  const copyWaitlistEmails = async () => {
    const emails = waitlist.map((w) => w.gmail).join(', ');
    if (!emails) return;
    await navigator.clipboard.writeText(emails);
    setCopiedWaitlist(true);
    setTimeout(() => setCopiedWaitlist(false), 2500);
  };

  const exportCsv = () => {
    downloadCsv(
      `paid-attendees-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Pass ID',
        'Name',
        'Gmail',
        'WhatsApp',
        'College/Year',
        'Amount (INR)',
        'Razorpay Payment ID',
        'Device Locked',
        'Registered At'
      ],
      attendees.map((a) => [
        a.pass_id,
        a.name,
        a.gmail,
        a.whatsapp,
        a.college_year,
        a.amount_paid_inr,
        a.razorpay_payment_id,
        a.device_hash ? 'Locked' : 'Unlocked',
        a.created_at
      ])
    );
  };

  const exportWaitlistCsv = () => {
    downloadCsv(
      `waitlist-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'Gmail', 'WhatsApp', 'College/Year', 'Joined At'],
      waitlist.map((w) => [w.name, w.gmail, w.whatsapp, w.college_year, w.created_at])
    );
  };

  const handleTogglePassStatus = async (attendee) => {
    const nextStatus = attendee.payment_status === 'PAID' ? 'REFUNDED' : 'PAID';
    setTogglingStatusId(attendee.id);
    try {
      const res = await fetch('/api/admin/toggle-pass-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attendee_id: attendee.id, next_status: nextStatus })
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (res.ok) {
        setAttendees((prev) =>
          prev.map((a) => (a.id === attendee.id ? { ...a, payment_status: nextStatus } : a))
        );
        setConfig((prev) =>
          prev
            ? {
                ...prev,
                seats_booked: Math.max(
                  0,
                  (prev.seats_booked || 0) + (nextStatus === 'REFUNDED' ? -1 : 1)
                )
              }
            : prev
        );
      }
    } finally {
      setTogglingStatusId(null);
    }
  };

  const handleDeleteFeedback = async (feedbackId) => {
    setDeletingFeedbackId(feedbackId);
    try {
      const res = await fetch('/api/admin/delete-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback_id: feedbackId })
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (res.ok) {
        setFeedback((prev) => prev.filter((f) => f.id !== feedbackId));
      }
    } finally {
      setDeletingFeedbackId(null);
    }
  };

  const exportFeedbackCsv = () => {
    downloadCsv(
      `feedback-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'Gmail', 'College/Year', 'Rating', 'Comment', 'Submitted At'],
      feedback.map((f) => [f.name, f.gmail, f.college_year, f.rating, f.comment, f.created_at])
    );
  };

  if (!authChecked) {
    return (
      <div className="max-w-md mx-auto py-24 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-zinc-900" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="bg-paper-grid min-h-[calc(100vh-4rem)] px-4 py-16">
        <div className="max-w-md mx-auto bg-white border border-stone-300 rounded-2xl overflow-hidden shadow-lg shadow-zinc-950/5">
          <div className="h-1.5 bg-zinc-950" />
          <div className="p-7 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-zinc-950 text-white flex items-center justify-center mx-auto shadow-sm">
                <Lock className="w-5 h-5 text-emerald-400" />
              </div>
              <h1 className="text-xl font-bold text-zinc-950">Host Admin Authentication</h1>
              <p className="text-xs text-zinc-500">
                Protected by server-verified secret &amp; 5-attempt IP rate limiting.
              </p>
            </div>

            {loginError && (
              <div className="bg-rose-50 text-rose-900 text-xs rounded-xl p-3 border border-rose-200">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Admin ID
                </label>
                <input
                  type="text"
                  required
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="Enter ADMIN_ID (e.g. host@masterclass.local)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Admin Secret Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter host admin password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                />
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 text-white font-semibold text-sm hover:bg-zinc-800 disabled:opacity-90 transition-colors shadow-sm"
              >
                {loggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
                Sign In to Dashboard
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-zinc-950">Host Admin &amp; CMS Dashboard</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {paidAttendees.length} Paid Attendees • {waitlistCount} Waitlist Signups
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {saveMessage && (
            <span
              className={`text-xs font-medium px-3 py-1.5 rounded-lg border ${saveMessage.startsWith('Error:')
                  ? 'bg-rose-50 text-rose-900 border-rose-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
            >
              {saveMessage}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 text-sm font-medium text-zinc-700 hover:bg-stone-50"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      {config && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Seats Booked
            </span>
            <p className="text-xl font-bold text-zinc-950 mt-1">
              {config.seats_booked} / {config.max_seats}
            </p>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Verified Revenue
            </span>
            <p className="text-xl font-bold text-emerald-700 mt-1">₹{totalRevenueInr}</p>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Waitlist Queue
            </span>
            <p className="text-xl font-bold text-zinc-950 mt-1">{waitlistCount}</p>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Join Gate Mode
            </span>
            <p
              className={`text-sm font-bold mt-2 ${config.force_open_gate ? 'text-amber-700' : 'text-emerald-700'
                }`}
            >
              {config.force_open_gate ? 'FORCE OPEN' : 'TIME-GATED (IST)'}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('attendees')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${activeTab === 'attendees'
              ? 'bg-zinc-950 text-white border-zinc-950 shadow-sm'
              : 'bg-white text-zinc-700 border-stone-200 hover:bg-stone-100 hover:text-zinc-950'
            }`}
        >
          <Users className="w-4 h-4" />
          Paid Attendees &amp; Anti-Piracy ({attendees.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('meet')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${activeTab === 'meet'
              ? 'bg-zinc-950 text-white border-zinc-950 shadow-sm'
              : 'bg-white text-zinc-700 border-stone-200 hover:bg-stone-100 hover:text-zinc-950'
            }`}
        >
          <Radio className="w-4 h-4" />
          Meet &amp; Schedule Controller
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('cms')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${activeTab === 'cms'
              ? 'bg-zinc-950 text-white border-zinc-950 shadow-sm'
              : 'bg-white text-zinc-700 border-stone-200 hover:bg-stone-100 hover:text-zinc-950'
            }`}
        >
          <Settings className="w-4 h-4" />
          Workshop CMS Editor
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('waitlist')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${activeTab === 'waitlist'
              ? 'bg-zinc-950 text-white border-zinc-950 shadow-sm'
              : 'bg-white text-zinc-700 border-stone-200 hover:bg-stone-100 hover:text-zinc-950'
            }`}
        >
          <ListChecks className="w-4 h-4" />
          Waitlist ({waitlistCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('feedback')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
            activeTab === 'feedback'
              ? 'bg-zinc-950 text-white border-zinc-950 shadow-sm'
              : 'bg-white text-zinc-700 border-stone-200 hover:bg-stone-100 hover:text-zinc-950'
          }`}
        >
          Feedback ({feedback.length})
        </button>
      </div>

      {/* TAB 1: Paid Attendees & Anti-Piracy */}
      {activeTab === 'attendees' && (
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, Gmail, Pass ID, WhatsApp..."
                className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyPaidWhitelist}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-700 shadow-sm"
              >
                {copiedWhitelist ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedWhitelist ? 'Gmail Whitelist Copied!' : 'Copy Paid Gmail Whitelist'}
              </button>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-zinc-700 text-xs font-semibold hover:bg-stone-50"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Admit Gmail</th>
                  <th className="py-3 px-3">WhatsApp</th>
                  <th className="py-3 px-3">Amount</th>
                  <th className="py-3 px-3">Pass ID</th>
                  <th className="py-3 px-3">Payment ID</th>
                  <th className="py-3 px-3">Device Lock</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {filteredAttendees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-zinc-500 text-sm">
                      No matching paid attendees found.
                    </td>
                  </tr>
                ) : (
                  filteredAttendees.map((a) => (
                    <tr key={a.id} className="hover:bg-stone-50">
                      <td className="py-3 px-3">
                        <div className="font-medium text-zinc-950">{a.name}</div>
                        <div className="text-xs text-zinc-500">{a.college_year}</div>
                      </td>
                      <td className="py-3 px-3 font-medium text-zinc-800">{a.gmail}</td>
                      <td className="py-3 px-3 text-zinc-900">{a.whatsapp}</td>
                      <td className="py-3 px-3 font-semibold text-emerald-700">
                        ₹{a.amount_paid_inr}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs font-semibold text-emerald-700">
                        {a.pass_id}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-zinc-500">
                        {a.razorpay_payment_id}
                      </td>
                      <td className="py-3 px-3">
                        {a.device_hash ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Locked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-zinc-900">
                            Unbound
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!a.device_hash || resettingId === a.id}
                            onClick={() => handleResetDevice(a.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-zinc-700 hover:bg-stone-100 disabled:opacity-40"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reset Device
                          </button>
                          <button
                            type="button"
                            disabled={togglingStatusId === a.id}
                            onClick={() => handleTogglePassStatus(a)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-40 ${
                              a.payment_status === 'PAID'
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {a.payment_status === 'PAID' ? 'Revoke' : 'Restore'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Waitlist Queue */}
      {activeTab === 'waitlist' && (
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={waitlistSearch}
                onChange={(e) => setWaitlistSearch(e.target.value)}
                placeholder="Search waitlist name, Gmail, WhatsApp..."
                className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyWaitlistEmails}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 shadow-sm"
              >
                {copiedWaitlist ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedWaitlist ? 'Waitlist Gmails Copied!' : 'Copy Waitlist Gmails'}
              </button>
              <button
                type="button"
                onClick={exportWaitlistCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-zinc-700 text-xs font-semibold hover:bg-stone-50"
              >
                <Download className="w-4 h-4" />
                Export Waitlist CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <th className="py-3 px-3">Name</th>
                  <th className="py-3 px-3">Gmail</th>
                  <th className="py-3 px-3">WhatsApp</th>
                  <th className="py-3 px-3">College / Year</th>
                  <th className="py-3 px-3">Joined At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {filteredWaitlist.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-zinc-500 text-sm">
                      No waitlist signups yet.
                    </td>
                  </tr>
                ) : (
                  filteredWaitlist.map((w) => (
                    <tr key={w.id} className="hover:bg-stone-50">
                      <td className="py-3 px-3 font-medium text-zinc-950">{w.name}</td>
                      <td className="py-3 px-3 font-medium text-zinc-800">{w.gmail}</td>
                      <td className="py-3 px-3 text-zinc-900">{w.whatsapp}</td>
                      <td className="py-3 px-3 text-zinc-900">{w.college_year}</td>
                      <td className="py-3 px-3 text-xs text-zinc-500">
                        {formatISTDateTime(w.created_at)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Student Feedback */}
      {activeTab === 'feedback' && (
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-zinc-950">
              Student Feedback ({feedback.length})
            </h2>
            <button
              type="button"
              onClick={exportFeedbackCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-zinc-700 text-xs font-semibold hover:bg-stone-50"
            >
              <Download className="w-4 h-4" />
              Export Feedback CSV
            </button>
          </div>
          {feedback.length === 0 ? (
            <p className="py-10 text-center text-zinc-500 text-sm">No student feedback yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {feedback.map((f) => (
                <div
                  key={f.id}
                  className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-zinc-950">{f.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                        {f.rating} / 5 ★
                      </span>
                      <button
                        type="button"
                        disabled={deletingFeedbackId === f.id}
                        onClick={() => handleDeleteFeedback(f.id)}
                        aria-label="Delete feedback"
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {f.gmail || 'No email'} {f.college_year ? `• ${f.college_year}` : ''}
                  </p>
                  <p className="text-xs text-zinc-700 leading-relaxed">{f.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Meet & Schedule Controller */}
      {activeTab === 'meet' && config && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <h2 className="text-lg font-bold text-slate-900">
              Google Meet &amp; Schedule Controller
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Session Date &amp; Start Time (IST)
                </label>
                {(() => {
                  const istVal = toISTInputValue(config.session_start_time) || '2026-12-27T18:00';
                  const istDate = istVal.slice(0, 10);
                  const [hh24Str, mmStr] = (istVal.slice(11, 16) || '18:00').split(':');
                  const hh24 = Number(hh24Str);
                  const ampm = hh24 >= 12 ? 'PM' : 'AM';
                  const hh12 = String(hh24 % 12 === 0 ? 12 : hh24 % 12).padStart(2, '0');

                  const updateIst = (newDate, newH12, newMm, newAmPm) => {
                    let h24 = Number(newH12) % 12;
                    if (newAmPm === 'PM') h24 += 12;
                    const h24Str = String(h24).padStart(2, '0');
                    setConfig({
                      ...config,
                      session_start_time: fromISTInputValue(`${newDate}T${h24Str}:${newMm}`)
                    });
                  };

                  return (
                    <div className="space-y-2">
                      <input
                        type="date"
                        value={istDate}
                        onChange={(e) => {
                          if (e.target.value) updateIst(e.target.value, hh12, mmStr, ampm);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={hh12}
                          onChange={(e) => updateIst(istDate, e.target.value, mmStr, ampm)}
                          aria-label="Hour (IST)"
                          className="px-2.5 py-2 rounded-xl border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                        >
                          {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(
                            (h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            )
                          )}
                        </select>
                        <select
                          value={mmStr}
                          onChange={(e) => updateIst(istDate, hh12, e.target.value, ampm)}
                          aria-label="Minute (IST)"
                          className="px-2.5 py-2 rounded-xl border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                        >
                          {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map(
                            (m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            )
                          )}
                        </select>
                        <select
                          value={ampm}
                          onChange={(e) => updateIst(istDate, hh12, mmStr, e.target.value)}
                          aria-label="AM/PM (IST)"
                          className="px-2.5 py-2 rounded-xl border border-stone-300 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-zinc-900"
                        >
                          <option value="AM">AM</option>
                          <option value="PM">PM</option>
                        </select>
                      </div>
                    </div>
                  );
                })()}
                <p className="text-[11px] font-medium text-emerald-700 mt-1">
                  Selected: {formatISTDateTime(config.session_start_time)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Duration (mins)
                  </label>
                  <input
                    type="number"
                    min={10}
                    value={config.session_duration_mins}
                    onChange={(e) =>
                      setConfig({ ...config, session_duration_mins: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Open Buffer (mins)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={config.early_join_buffer_mins}
                    onChange={(e) =>
                      setConfig({ ...config, early_join_buffer_mins: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Secret Google Meet URL (Server-Only)
              </label>
              <div className="flex gap-2">
                <input
                  type={showMeetUrl ? 'text' : 'password'}
                  value={config.meet_url || ''}
                  onChange={(e) => setConfig({ ...config, meet_url: e.target.value })}
                  placeholder="https://meet.google.com/xxx-yyyy-zzz"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-stone-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                <button
                  type="button"
                  onClick={() => setShowMeetUrl((s) => !s)}
                  aria-label={showMeetUrl ? 'Hide Meet URL' : 'Show Meet URL'}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-zinc-900 hover:bg-stone-50"
                >
                  {showMeetUrl ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                Never exposed to public APIs or frontend code. Returned only after Pass + Gmail +
                Time + Device verification.
              </p>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => saveConfig()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 text-white font-semibold text-sm hover:bg-zinc-800 disabled:opacity-90 shadow-sm"
            >
              <Save className="w-4 h-4" />
              Save Schedule &amp; Meet Link
            </button>
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* Force Open / Lock Gate Override */}
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-zinc-950">Live Join Gate Override</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Bypass the scheduled time-window immediately if needed.
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${config.force_open_gate
                      ? 'bg-emerald-900 text-white'
                      : 'bg-stone-100 text-zinc-700'
                    }`}
                >
                  {config.force_open_gate ? 'FORCE OPEN' : 'TIME-GATED'}
                </span>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleToggleForceGate}
                className={`w-full py-2.5 px-4 rounded-xl font-semibold text-sm transition-colors disabled:opacity-90 ${config.force_open_gate
                    ? 'bg-amber-900 text-white hover:bg-amber-700'
                    : 'bg-emerald-900 text-white hover:bg-emerald-700'
                  }`}
              >
                {config.force_open_gate ? 'Lock Gate to Schedule' : 'Force Open Gate Now'}
              </button>
            </div>

            {/* Registration Open / Closed Override */}
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-zinc-950">Student Registrations</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Immediately pause or reopen new seat bookings.
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                    config.registration_open !== false
                      ? 'bg-emerald-600 text-white'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {config.registration_open !== false ? 'OPEN' : 'CLOSED'}
                </span>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleToggleRegistration}
                className={`w-full py-2.5 px-4 rounded-xl font-semibold text-sm transition-colors disabled:opacity-60 ${
                  config.registration_open !== false
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                {config.registration_open !== false
                  ? 'Turn Registration OFF Now'
                  : 'Turn Registration ON'}
              </button>
            </div>

            {/* Read-only Env Payment Status */}
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-zinc-950">Payment Config (Server .env)</h3>
              </div>
              <div className="text-xs text-zinc-900 space-y-2 bg-stone-50 border border-stone-200 rounded-xl p-3.5">
                <div className="flex justify-between">
                  <span>Razorpay Key ID:</span>
                  <span className="font-mono font-semibold text-zinc-950">
                    {envPayment?.razorpay_key_id_masked}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Mode:</span>
                  <span
                    className={`uppercase font-semibold ${envPayment?.razorpay_mode === 'live' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                  >
                    {envPayment?.razorpay_mode}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-900 shrink-0" />
                Keys are locked in server environment variables and cannot be altered via UI.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Workshop CMS Editor */}
      {activeTab === 'cms' && config && (
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Workshop Title
              </label>
              <input
                type="text"
                value={config.title}
                onChange={(e) => setConfig({ ...config, title: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Subtitle</label>
              <textarea
                rows={2}
                value={config.subtitle}
                onChange={(e) => setConfig({ ...config, subtitle: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Original Price / Cut Price (₹ INR)
                </label>
                <input
                  type="number"
                  min={1}
                  value={config.original_price_inr ?? 399}
                  onChange={(e) =>
                    setConfig({ ...config, original_price_inr: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                <p className="text-[11px] font-medium text-emerald-700 mt-1">
                  Selected: {formatISTDateTime(config.session_start_time)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Discounted Offer Price (₹ INR)
                </label>
                <input
                  type="number"
                  min={1}
                  value={config.price_inr}
                  onChange={(e) => setConfig({ ...config, price_inr: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                <p className="text-[11px] font-medium text-emerald-700 mt-1">
                  Selected: {formatISTDateTime(config.session_start_time)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Max Seats
                </label>
                <input
                  type="number"
                  min={1}
                  value={config.max_seats}
                  onChange={(e) => setConfig({ ...config, max_seats: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                <p className="text-[11px] font-medium text-emerald-700 mt-1">
                  Selected: {formatISTDateTime(config.session_start_time)}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Host Name
              </label>
              <input
                type="text"
                value={config.host_name}
                onChange={(e) => setConfig({ ...config, host_name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Host Credentials
              </label>
              <input
                type="text"
                value={config.host_credentials}
                onChange={(e) => setConfig({ ...config, host_credentials: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Host Bio</label>
              <textarea
                rows={2}
                value={config.host_bio}
                onChange={(e) => setConfig({ ...config, host_bio: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Top Promo Banner Text (leave blank to hide)
              </label>
              <input
                type="text"
                value={config.banner_text || ''}
                onChange={(e) => setConfig({ ...config, banner_text: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Hero Live Badge
              </label>
              <input
                type="text"
                value={config.hero_badge || ''}
                onChange={(e) => setConfig({ ...config, hero_badge: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Target Audience (&quot;Built for&quot;)
              </label>
              <input
                type="text"
                value={config.target_audience || ''}
                onChange={(e) => setConfig({ ...config, target_audience: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Student Support Contact (Email / WhatsApp)
              </label>
              <input
                type="text"
                value={config.support_contact || ''}
                onChange={(e) => setConfig({ ...config, support_contact: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            {/* Startup Big Poster Popup CMS */}
            <div className="md:col-span-2 bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-zinc-950 text-sm">
                    Startup Big Poster Popup (On Website Open)
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Shows a full poster popup as soon as a student opens the website.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.poster_enabled)}
                    onChange={(e) => setConfig({ ...config, poster_enabled: e.target.checked })}
                    className="rounded border-stone-300"
                  />
                  Enable Poster Popup
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="url"
                  placeholder="Poster Image URL (https://.../poster.jpg)"
                  value={config.poster_url || ''}
                  onChange={(e) => setConfig({ ...config, poster_url: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                <input
                  type="url"
                  placeholder="Poster Click Link (Optional https://...)"
                  value={config.poster_link || ''}
                  onChange={(e) => setConfig({ ...config, poster_link: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
            </div>
          </div>

          {/* Learning Outcomes */}
          <div className="border-t border-stone-200 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-zinc-950 text-sm">
                Learning Outcomes (&quot;What You Will Master&quot; Cards)
              </h3>
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    learning_outcomes: [
                      ...(config.learning_outcomes || []),
                      { title: '', description: '' }
                    ]
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-100 text-zinc-800 border border-stone-200 text-xs font-semibold hover:bg-stone-200"
              >
                <Plus className="w-3.5 h-3.5" /> Add Outcome
              </button>
            </div>

            {(config.learning_outcomes || []).map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-stone-50 border border-stone-200 p-3 rounded-xl"
              >
                <input
                  type="text"
                  placeholder="Outcome Title"
                  value={item.title}
                  onChange={(e) => {
                    const next = [...(config.learning_outcomes || [])];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setConfig({ ...config, learning_outcomes: next });
                  }}
                  className="md:col-span-4 px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
                <input
                  type="text"
                  placeholder="Description"
                  value={item.description}
                  onChange={(e) => {
                    const next = [...(config.learning_outcomes || [])];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setConfig({ ...config, learning_outcomes: next });
                  }}
                  className="md:col-span-7 px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
                <button
                  type="button"
                  aria-label="Remove outcome"
                  onClick={() => {
                    const next = (config.learning_outcomes || []).filter((_, i) => i !== idx);
                    setConfig({ ...config, learning_outcomes: next });
                  }}
                  className="md:col-span-1 flex items-center justify-center text-rose-900 hover:bg-rose-50 rounded-lg p-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Curriculum Modules */}
          <div className="border-t border-stone-200 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-zinc-950 text-sm">Curriculum Modules</h3>
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    curriculum_modules: [
                      ...(config.curriculum_modules || []),
                      { time: '00 - 15 min', title: '', description: '' }
                    ]
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-100 text-zinc-800 border border-stone-200 text-xs font-semibold hover:bg-stone-200"
              >
                <Plus className="w-3.5 h-3.5" /> Add Module
              </button>
            </div>

            {(config.curriculum_modules || []).map((mod, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-stone-50 border border-stone-200 p-3 rounded-xl"
              >
                <input
                  type="text"
                  placeholder="00 - 15 min"
                  value={mod.time}
                  onChange={(e) => {
                    const next = [...config.curriculum_modules];
                    next[idx] = { ...next[idx], time: e.target.value };
                    setConfig({ ...config, curriculum_modules: next });
                  }}
                  className="md:col-span-2 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-mono"
                />
                <input
                  type="text"
                  placeholder="Module Title"
                  value={mod.title}
                  onChange={(e) => {
                    const next = [...config.curriculum_modules];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setConfig({ ...config, curriculum_modules: next });
                  }}
                  className="md:col-span-4 px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
                <input
                  type="text"
                  placeholder="Description"
                  value={mod.description}
                  onChange={(e) => {
                    const next = [...config.curriculum_modules];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setConfig({ ...config, curriculum_modules: next });
                  }}
                  className="md:col-span-5 px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
                <button
                  type="button"
                  aria-label="Remove module"
                  onClick={() => {
                    const next = config.curriculum_modules.filter((_, i) => i !== idx);
                    setConfig({ ...config, curriculum_modules: next });
                  }}
                  className="md:col-span-1 flex items-center justify-center text-rose-900 hover:bg-rose-50 rounded-lg p-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Included Bonus Perks */}
          <div className="border-t border-stone-200 pt-5 space-y-2">
            <label className="block font-bold text-zinc-950 text-sm">
              Included With Pass — Bonus Perks (one per line)
            </label>
            <textarea
              rows={4}
              value={(config.bonus_perks || []).join('\n')}
              onChange={(e) =>
                setConfig({
                  ...config,
                  bonus_perks: e.target.value.split('\n')
                })
              }
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </div>

          {/* Entry Rules */}
          <div className="border-t border-stone-200 pt-5 space-y-2">
            <label className="block font-bold text-zinc-950 text-sm">
              Entry Rules (one per line)
            </label>
            <textarea
              rows={4}
              value={(config.entry_rules || []).join('\n')}
              onChange={(e) =>
                setConfig({
                  ...config,
                  entry_rules: e.target.value.split('\n')
                })
              }
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </div>

          {/* Student FAQs */}
          <div className="border-t border-stone-200 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-zinc-950 text-sm">Student FAQs</h3>
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    faqs: [...(config.faqs || []), { q: '', a: '' }]
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-100 text-zinc-800 border border-stone-200 text-xs font-semibold hover:bg-stone-200"
              >
                <Plus className="w-3.5 h-3.5" /> Add FAQ
              </button>
            </div>

            {(config.faqs || []).map((faq, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-stone-50 border border-stone-200 p-3 rounded-xl"
              >
                <input
                  type="text"
                  placeholder="Question"
                  value={faq.q}
                  onChange={(e) => {
                    const next = [...(config.faqs || [])];
                    next[idx] = { ...next[idx], q: e.target.value };
                    setConfig({ ...config, faqs: next });
                  }}
                  className="md:col-span-5 px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
                <input
                  type="text"
                  placeholder="Answer"
                  value={faq.a}
                  onChange={(e) => {
                    const next = [...(config.faqs || [])];
                    next[idx] = { ...next[idx], a: e.target.value };
                    setConfig({ ...config, faqs: next });
                  }}
                  className="md:col-span-6 px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
                <button
                  type="button"
                  aria-label="Remove FAQ"
                  onClick={() => {
                    const next = (config.faqs || []).filter((_, i) => i !== idx);
                    setConfig({ ...config, faqs: next });
                  }}
                  className="md:col-span-1 flex items-center justify-center text-rose-900 hover:bg-rose-50 rounded-lg p-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Discount Coupons */}
          <div className="border-t border-stone-200 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-zinc-950 text-sm">
                Discount Coupons (Gift Animation Checkout)
              </h3>
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    coupons: [
                      ...(config.coupons || []),
                      { code: '', discount_inr: 10, active: true }
                    ]
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-100 text-zinc-800 border border-stone-200 text-xs font-semibold hover:bg-stone-200"
              >
                <Plus className="w-3.5 h-3.5" /> Add Coupon
              </button>
            </div>

            {(config.coupons || []).map((coupon, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-stone-50 border border-stone-200 p-3 rounded-xl items-center"
              >
                <input
                  type="text"
                  placeholder="COUPON CODE (e.g. MASTER10)"
                  value={coupon.code}
                  onChange={(e) => {
                    const next = [...(config.coupons || [])];
                    next[idx] = { ...next[idx], code: e.target.value.toUpperCase() };
                    setConfig({ ...config, coupons: next });
                  }}
                  className="md:col-span-5 px-3 py-1.5 rounded-lg border border-stone-300 font-mono text-xs"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Discount ₹"
                  value={coupon.discount_inr}
                  onChange={(e) => {
                    const next = [...(config.coupons || [])];
                    next[idx] = { ...next[idx], discount_inr: Number(e.target.value) };
                    setConfig({ ...config, coupons: next });
                  }}
                  className="md:col-span-3 px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
                <label className="md:col-span-3 inline-flex items-center gap-2 text-xs font-medium text-zinc-700 px-2">
                  <input
                    type="checkbox"
                    checked={coupon.active !== false}
                    onChange={(e) => {
                      const next = [...(config.coupons || [])];
                      next[idx] = { ...next[idx], active: e.target.checked };
                      setConfig({ ...config, coupons: next });
                    }}
                    className="rounded border-stone-300"
                  />
                  Active
                </label>
                <button
                  type="button"
                  aria-label="Remove coupon"
                  onClick={() => {
                    const next = (config.coupons || []).filter((_, i) => i !== idx);
                    setConfig({ ...config, coupons: next });
                  }}
                  className="md:col-span-1 flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-lg p-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => saveConfig()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 text-white font-semibold text-sm hover:bg-zinc-800 disabled:opacity-90 shadow-sm"
          >
            <Save className="w-4 h-4" />
            Save CMS Changes
          </button>
        </div>
      )}
    </div>
  );
}
