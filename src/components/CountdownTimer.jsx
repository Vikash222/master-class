import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { formatDuration } from '../utils/formatters.js';

export default function CountdownTimer({ targetIso, label = 'Starts In (IST)' }) {
  const [secondsLeft, setSecondsLeft] = useState(() => {
    const diff = Math.floor((new Date(targetIso).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  });

  useEffect(() => {
    const update = () => {
      const diff = Math.floor((new Date(targetIso).getTime() - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, diff));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  const { days, hours, mins, secs } = formatDuration(secondsLeft);

  if (secondsLeft <= 0) {
    return (
      <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-900 animate-pulse" />
        Session Window Active
      </div>
    );
  }

  const cells = [
    { val: String(days).padStart(2, '0'), unit: 'Days' },
    { val: hours, unit: 'Hrs' },
    { val: mins, unit: 'Min' },
    { val: secs, unit: 'Sec' }
  ];

  return (
    <div>
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-2.5">
        <Clock className="w-3.5 h-3.5 text-emerald-700" />
        {label}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {cells.map((c) => (
          <div
            key={c.unit}
            className="bg-stone-50 border border-stone-200 rounded-xl py-2.5 px-2 text-center"
          >
            <div className="font-mono text-lg sm:text-xl font-bold text-zinc-950 leading-tight tabular-nums">
              {c.val}
            </div>
            <div className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-0.5">
              {c.unit}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
