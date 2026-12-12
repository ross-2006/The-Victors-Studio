"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, Loader2, ArrowLeft, AlertCircle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PaymentConfirmation } from "@/components/PaymentConfirmation";
import { BookingRow } from "@/lib/db";

function TrackBookingContent() {
  const searchParams = useSearchParams();
  const initialRef = searchParams.get("ref") || "";

  const [refInput, setRefInput] = useState(initialRef);
  const [booking, setBooking] = useState<BookingRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookupBooking = useCallback(async (code: string) => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setError("Please enter your Reference ID (e.g., TVS-26-1048).");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(trimmed)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setBooking(null);
        setError(data.error || "Booking not found.");
      } else {
        setBooking(data.booking);
      }
    } catch {
      setError("Network error while checking your booking status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialRef) {
      lookupBooking(initialRef);
    }
  }, [initialRef, lookupBooking]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    lookupBooking(refInput);
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14 space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink/60 hover:text-ink mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to The Victors Studio
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">
          My Bookings
        </h1>
        <p className="mt-1.5 text-sm text-ink/65">
          Enter your Reference ID to view your booking status, 4-hour payment timer, or
          upload your GCash/BDO payment screenshot.
        </p>
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-ink/15 bg-white p-4 sm:p-5 shadow-sm space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-bronze" />
            <input
              type="text"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value.toUpperCase())}
              placeholder="Enter Reference ID (e.g., TVS-26-1048)"
              className="w-full rounded-xl border border-ink/20 bg-canvas pl-10 pr-4 py-3 text-sm font-mono font-semibold text-ink placeholder:font-sans placeholder:font-normal placeholder:text-ink/40 focus:border-bronze focus:outline-none focus:ring-2 focus:ring-bronze/20"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-ink/85 disabled:opacity-50 transition-colors shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking...
              </>
            ) : (
              "Check Status"
            )}
          </button>
        </div>

        {/* Helpful demo quick-fills */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink/55">
          <span>Demo Reference IDs:</span>
          {["TVS-26-1048", "TVS-26-1042"].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setRefInput(sample);
                lookupBooking(sample);
              }}
              className="rounded-md border border-ink/15 bg-canvas px-2 py-0.5 font-mono text-[11px] font-semibold text-ink hover:border-bronze transition-colors"
            >
              {sample}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {booking && (
        <PaymentConfirmation
          booking={booking}
          onBookingUpdated={(updated) => setBooking(updated)}
          showTrackLink={false}
        />
      )}
    </main>
  );
}

export default function TrackPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Navbar />
      <Suspense
        fallback={
          <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-ink/60">
            Loading booking tracker...
          </div>
        }
      >
        <TrackBookingContent />
      </Suspense>
    </div>
  );
}
