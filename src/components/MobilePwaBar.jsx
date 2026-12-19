import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Compass, KeyRound, Lock, Download, X, Share } from 'lucide-react';

function isStandaloneMode() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  const ua = window.navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

export default function MobilePwaBar() {
  const { pathname } = useLocation();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(() => isStandaloneMode());

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    if (!isStandaloneMode() && isIosSafari()) {
      setShowIosGuide(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      setDeferredPrompt(null);
      setInstalled(true);
    }
  };

  const tabClass = (active) =>
    `flex-1 flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold transition-colors ${
      active ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
    }`;

  return (
    <>
      {/* Install App Banner (Android/Chrome prompt or iOS Safari guide) */}
      {!installed && !dismissed && (deferredPrompt || showIosGuide) && (
        <div className="no-print fixed bottom-16 md:bottom-4 right-3 left-3 md:left-auto md:max-w-sm z-40 bg-zinc-950 text-white border border-zinc-800 rounded-2xl p-3.5 shadow-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icons/icon-192.png"
              alt="Masterclass App"
              className="w-10 h-10 rounded-xl border border-zinc-800 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">Install Masterclass App</p>
              {deferredPrompt ? (
                <p className="text-[11px] text-zinc-300 truncate">
                  Quick 1-tap access to Pass &amp; Join Gate
                </p>
              ) : (
                <p className="text-[11px] text-zinc-300 flex items-center gap-1">
                  Tap <Share className="w-3 h-3 text-emerald-400 inline shrink-0" /> then &quot;Add
                  to Home Screen&quot;
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {deferredPrompt && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
              >
                <Download className="w-3.5 h-3.5" />
                Install
              </button>
            )}
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss install prompt"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Native Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-stone-200 flex items-center h-16 pb-[env(safe-area-inset-bottom)] shadow-lg"
      >
        <Link to="/" className={tabClass(pathname === '/')}>
          <Compass
            className={`w-5 h-5 ${pathname === '/' ? 'text-emerald-700' : 'text-zinc-400'}`}
          />
          <span>Overview</span>
        </Link>
        <Link to="/join" className={tabClass(pathname === '/join')}>
          <KeyRound
            className={`w-5 h-5 ${pathname === '/join' ? 'text-emerald-700' : 'text-zinc-400'}`}
          />
          <span>Join Gate</span>
        </Link>
        <Link to="/admin" className={tabClass(pathname === '/admin')}>
          <Lock
            className={`w-5 h-5 ${pathname === '/admin' ? 'text-emerald-700' : 'text-zinc-400'}`}
          />
          <span>Admin</span>
        </Link>
      </nav>
    </>
  );
}
