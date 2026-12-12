"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

interface CountdownTimerProps {
  deadlineISO: string;
  compact?: boolean;
  onExpire?: () => void;
}

function getRemainingMs(deadlineISO: string): number {
  return Math.max(0, new Date(deadlineISO).getTime() - Date.now());
}

export function CountdownTimer({
  deadlineISO,
  compact = false,
  onExpire,
}: CountdownTimerProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    getRemainingMs(deadlineISO)
  );

  useEffect(() => {
    setRemainingMs(getRemainingMs(deadlineISO));
    const interval = setInterval(() => {
      const next = getRemainingMs(deadlineISO);
      setRemainingMs(next);
      if (next === 0) {
        clearInterval(interval);
        onExpire?.();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [deadlineISO, onExpire]);

  const totalSeconds = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const formatted = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
    2,
    "0"
  )}:${String(seconds).padStart(2, "0")}`;

  if (remainingMs === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 tabular-nums">
        <Clock className="h-3.5 w-3.5" />
        Hold Expired
      </span>
    );
  }

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-800 tabular-nums">
        <Clock className="h-3 w-3" />
        {formatted}
      </span>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-bronze/35 bg-beige px-3.5 py-2 text-ink">
      <Clock className="h-4 w-4 text-bronze shrink-0" />
      <div className="leading-tight">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-ink/60">
          Payment Hold Expires In
        </span>
        <span className="font-mono text-lg font-bold tracking-tight text-ink tabular-nums">
          {formatted}
        </span>
      </div>
    </div>
  );
}
