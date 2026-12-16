import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, KeyRound, Lock } from 'lucide-react';

export default function Navbar() {
  const { pathname } = useLocation();

  const linkClass = (active) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${active
      ? 'bg-zinc-950 text-white shadow-sm'
      : 'text-zinc-900 hover:text-zinc-950 hover:bg-stone-100'
    }`;

  return (
    <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-zinc-950 text-white flex items-center justify-center shadow-sm group-hover:bg-zinc-800 transition-colors">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <span className="font-semibold text-zinc-950 tracking-tight block leading-none">
              Masterclass Portal
            </span>
            <span className="text-[11px] text-emerald-700 font-semibold">
              Verified Live Access
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          <Link to="/" className={linkClass(pathname === '/')}>
            Overview
          </Link>
          <Link to="/join" className={linkClass(pathname === '/join')}>
            <KeyRound className="w-4 h-4" />
            Join Gate
          </Link>
          <Link to="/admin" className={linkClass(pathname === '/admin')}>
            <Lock className="w-4 h-4" />
            Host Admin
          </Link>
        </nav>
      </div>
    </header>
  );
}
