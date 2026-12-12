"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Lock,
  LogOut,
  RefreshCw,
  CheckCircle2,
  XCircle,
  CalendarOff,
  Trash2,
  Clock,
  Wallet,
  CalendarCheck2,
  Loader2,
  AlertCircle,
  Calendar as CalendarIcon,
  List,
  QrCode,
  Upload,
  Image as ImageIcon,
  Edit3,
  X,
  RotateCcw,
  ChevronDown,
  Save,
  ArrowLeft,
  Download,
  FileSpreadsheet,
  DatabaseBackup,
} from "lucide-react";
import { BookingRow, BlockedSlotRow, QrSettings } from "@/lib/db";
import { BookingStatus, HeroSlide, RATE_TIERS, RateTier } from "@/lib/constants";
import {
  computeEndTime,
  formatDateReadable,
  formatPeso,
  formatTime12h,
  getAllBoundaryTimeOptions,
  getAllStartTimeOptions,
  getManilaTodayISO,
} from "@/lib/time";
import { BrandMark } from "./Navbar";
import { StatusBadge } from "./StatusBadge";
import { CountdownTimer } from "./CountdownTimer";
import { AdminCalendar } from "./AdminCalendar";
import { compressImageForUpload } from "@/lib/imageCompress";

interface AdminPayload {
  bookings: BookingRow[];
  blockedSlots: BlockedSlotRow[];
  qrSettings: QrSettings;
  heroSlides: HeroSlide[];
  metrics: {
    pendingCount: number;
    todayConfirmedCount: number;
    monthlyConfirmedRevenue: number;
    totalCount: number;
  };
  countsByStatus: Record<"ALL" | BookingStatus, number>;
}

const FILTER_TABS: Array<{ key: "ALL" | BookingStatus; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "PENDING_PAYMENT", label: "Pending Payment" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "EXPIRED", label: "Expired" },
  { key: "CANCELLED", label: "Cancelled" },
];

const QUICK_BLOCK_REASONS = [
  "DanzKids Studio Class",
  "DanzTeens Studio Class",
  "DanzVibe Open Class",
  "Private Event / Maintenance",
];

export function AdminDashboardClient({
  initialAuthenticated,
}: {
  initialAuthenticated: boolean;
}) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [passcode, setPasscode] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [data, setData] = useState<AdminPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeView, setActiveView] = useState<"queue" | "calendar">("queue");
  const [statusFilter, setStatusFilter] = useState<"ALL" | BookingStatus>("ALL");
  const [actionId, setActionId] = useState<number | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Manual / Recurring Slot Blocker state
  const [blockDate, setBlockDate] = useState(() => getManilaTodayISO());
  const [blockStart, setBlockStart] = useState("10:00");
  const [blockEnd, setBlockEnd] = useState("12:00");
  const [blockReason, setBlockReason] = useState("");
  const [repeatWeeks, setRepeatWeeks] = useState<number>(1);
  const [savingBlock, setSavingBlock] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);

  // QR Code Manager state
  const [uploadingQr, setUploadingQr] = useState<"gcash" | "bdo" | null>(null);
  const [qrMessage, setQrMessage] = useState<string | null>(null);

  // Curated Hero Photos Manager state
  const [uploadingHeroIdx, setUploadingHeroIdx] = useState<number | null>(null);
  const [savingHeroTextIdx, setSavingHeroTextIdx] = useState<number | null>(null);
  const [heroDrafts, setHeroDrafts] = useState<
    Record<number, { tag: string; caption: string }>
  >({});
  const [heroMessage, setHeroMessage] = useState<string | null>(null);

  // Header dropdown menu state
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);

  // Receipt Lightbox & Quick Edit/Reschedule Modal state
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [editingBooking, setEditingBooking] = useState<BookingRow | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editDuration, setEditDuration] = useState(2);
  const [editTier, setEditTier] = useState<RateTier>("WITH_AC");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const boundaryTimes = useMemo(() => getAllBoundaryTimeOptions(), []);
  const startTimeOptions = useMemo(() => getAllStartTimeOptions(), []);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setBannerError(null);
    try {
      const res = await fetch("/api/admin/bookings", { cache: "no-store" });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setBannerError(json.error || "Failed to load dashboard.");
      } else {
        setData(json);
        if (Array.isArray(json.heroSlides)) {
          const drafts: Record<number, { tag: string; caption: string }> = {};
          json.heroSlides.forEach((s: HeroSlide, idx: number) => {
            drafts[idx] = { tag: s.tag, caption: s.caption };
          });
          setHeroDrafts(drafts);
        }
      }
    } catch {
      setBannerError("Network error while refreshing dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      fetchDashboard();
    }
  }, [authenticated, fetchDashboard]);

  function openEditModal(booking: BookingRow) {
    setEditingBooking(booking);
    setEditDate(booking.booking_date);
    setEditStart(booking.start_time);
    setEditDuration(booking.duration_hours);
    setEditTier(booking.tier);
    setEditError(null);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.error || "Invalid passcode.");
      } else {
        setAuthenticated(true);
        setPasscode("");
      }
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/login", { method: "DELETE" });
    setAuthenticated(false);
    setData(null);
  }

  async function handleBookingAction(id: number, action: "CONFIRM" | "CANCEL") {
    setActionId(id);
    setBannerError(null);
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerError(json.error || "Failed to update booking.");
      } else {
        if (editingBooking?.id === id) {
          setEditingBooking(json.booking);
        }
        await fetchDashboard();
      }
    } catch {
      setBannerError("Network error while updating booking.");
    } finally {
      setActionId(null);
    }
  }

  async function handleRescheduleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editingBooking) return;
    setEditError(null);
    setEditSaving(true);
    try {
      const res = await fetch(`/api/admin/bookings/${editingBooking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESCHEDULE",
          booking_date: editDate,
          start_time: editStart,
          duration_hours: editDuration,
          tier: editTier,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setEditError(json.error || "Could not reschedule booking.");
      } else {
        setEditingBooking(null);
        await fetchDashboard();
      }
    } catch {
      setEditError("Network error while rescheduling.");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleCreateBlock(e: React.FormEvent) {
    e.preventDefault();
    setBlockError(null);
    setSavingBlock(true);
    try {
      const res = await fetch("/api/admin/blocked-slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          block_date: blockDate,
          start_time: blockStart,
          end_time: blockEnd,
          reason: blockReason,
          repeat_weeks: repeatWeeks,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBlockError(json.error || "Could not block slot.");
      } else {
        setBlockReason("");
        setRepeatWeeks(1);
        await fetchDashboard();
      }
    } catch {
      setBlockError("Network error while blocking slot.");
    } finally {
      setSavingBlock(false);
    }
  }

  async function handleDeleteBlock(id: number) {
    setBannerError(null);
    try {
      const res = await fetch(`/api/admin/blocked-slots/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setBannerError("Failed to remove blocked slot.");
      } else {
        await fetchDashboard();
      }
    } catch {
      setBannerError("Network error while removing blocked slot.");
    }
  }

  async function handleUploadQr(
    provider: "gcash" | "bdo",
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(provider);
    setQrMessage(null);
    try {
      const optimized = await compressImageForUpload(file, {
        maxDimension: 900,
        quality: 0.92,
        keepPng: true,
      });
      const formData = new FormData();
      formData.append("provider", provider);
      formData.append("file", optimized);

      const res = await fetch("/api/admin/qr", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerError(json.error || "Failed to upload QR code.");
      } else {
        setQrMessage(
          `${provider.toUpperCase()} QR code updated! Clients now see it on the payment screen.`
        );
        await fetchDashboard();
      }
    } catch {
      setBannerError("Network error while uploading QR code.");
    } finally {
      setUploadingQr(null);
      e.target.value = "";
    }
  }

  async function handleRemoveQr(provider: "gcash" | "bdo") {
    setQrMessage(null);
    const res = await fetch(`/api/admin/qr?provider=${provider}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setQrMessage(`${provider.toUpperCase()} QR reverted to placeholder.`);
      await fetchDashboard();
    }
  }

  async function handleUploadHeroSlide(
    index: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHeroIdx(index);
    setHeroMessage(null);
    try {
      const optimized = await compressImageForUpload(file, {
        maxDimension: 1400,
        quality: 0.84,
      });
      const formData = new FormData();
      formData.append("index", String(index));
      formData.append("file", optimized);

      const res = await fetch("/api/admin/hero-slides", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerError(json.error || "Failed to update hero photo.");
      } else {
        setHeroMessage(`Hero photo #${index + 1} updated live on the homepage!`);
        await fetchDashboard();
      }
    } catch {
      setBannerError("Network error while uploading hero photo.");
    } finally {
      setUploadingHeroIdx(null);
      e.target.value = "";
    }
  }

  async function handleSaveHeroText(index: number) {
    const draft = heroDrafts[index];
    if (!draft) return;
    setSavingHeroTextIdx(index);
    setHeroMessage(null);
    try {
      const formData = new FormData();
      formData.append("index", String(index));
      formData.append("tag", draft.tag);
      formData.append("caption", draft.caption);

      const res = await fetch("/api/admin/hero-slides", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerError(json.error || "Failed to update slide text.");
      } else {
        setHeroMessage(`Slide #${index + 1} title & description saved!`);
        await fetchDashboard();
      }
    } catch {
      setBannerError("Network error while saving slide text.");
    } finally {
      setSavingHeroTextIdx(null);
    }
  }

  async function handleResetHeroSlide(index: number) {
    setHeroMessage(null);
    const res = await fetch(`/api/admin/hero-slides?index=${index}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setHeroMessage(`Hero photo #${index + 1} reset to default studio photo.`);
      await fetchDashboard();
    }
  }

  // LOGIN GATE
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm rounded-2xl border border-ink/15 bg-white p-6 sm:p-7 shadow-sm space-y-6">
          <div className="flex items-center gap-3">
            <BrandMark size="lg" />
            <div>
              <h1 className="font-display text-lg font-bold text-ink">
                Admin Portal
              </h1>
              <p className="text-xs text-ink/60">The Victors Studio</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-passcode"
                className="block text-xs font-semibold text-ink/75 mb-1.5"
              >
                Admin Passcode
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-bronze" />
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter studio passcode"
                  className="w-full rounded-xl border border-ink/20 bg-canvas pl-9 pr-3.5 py-2.5 text-sm text-ink focus:border-bronze focus:outline-none focus:ring-2 focus:ring-bronze/20"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-ink/50">
                Configurable via <code className="font-mono">ADMIN_PASSCODE</code> in{" "}
                <code className="font-mono">.env.local</code>.
              </p>
            </div>

            {loginError && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-ink py-3 text-sm font-semibold text-white hover:bg-ink/85 disabled:opacity-50 transition-colors"
            >
              {loggingIn ? "Signing In..." : "Unlock Dashboard"}
            </button>
          </form>

          <div className="border-t border-beige pt-4 text-center">
            <Link
              href="/"
              className="text-xs font-semibold text-ink/60 hover:text-ink transition-colors"
            >
              ← Return to Public Booking Site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const visibleBookings = (data?.bookings ?? []).filter((b) =>
    statusFilter === "ALL" ? true : b.status === statusFilter
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-ink text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandMark size="md" />
            <span className="font-display text-sm sm:text-base font-bold tracking-tight">
              The Victors Studio · Admin Portal
            </span>
          </div>

          {/* Single Dropdown Menu to prevent accidental Sign Out */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setHeaderMenuOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
              aria-expanded={headerMenuOpen}
            >
              <span>Menu</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  headerMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {headerMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setHeaderMenuOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-52 rounded-xl border border-ink/15 bg-white p-1.5 text-ink shadow-xl z-40">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      fetchDashboard();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-ink hover:bg-beige transition-colors"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-bronze ${
                        loading ? "animate-spin" : ""
                      }`}
                    />
                    Refresh Data
                  </button>
                  <a
                    href="/api/admin/export?format=csv"
                    onClick={() => setHeaderMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-ink hover:bg-beige transition-colors"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-bronze" />
                    Export Bookings (CSV)
                  </a>
                  <Link
                    href="/"
                    onClick={() => setHeaderMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-ink hover:bg-beige transition-colors"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 text-bronze" />
                    Back to Booking Page
                  </Link>
                  <div className="my-1 border-t border-beige" />
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      handleLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        {bannerError && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{bannerError}</span>
          </div>
        )}

        {/* OVERVIEW METRICS */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ink/55">
              <span>Pending Verifications</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-ink tabular-nums">
              {data?.metrics.pendingCount ?? "—"}
            </p>
            <p className="mt-1 text-xs text-ink/55">
              Active 4-hour holds awaiting GCash/BDO check
            </p>
          </div>

          <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ink/55">
              <span>Today&apos;s Confirmed</span>
              <CalendarCheck2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-ink tabular-nums">
              {data?.metrics.todayConfirmedCount ?? "—"}
            </p>
            <p className="mt-1 text-xs text-ink/55">
              Locked sessions scheduled for today
            </p>
          </div>

          <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ink/55">
              <span>Monthly Confirmed Revenue</span>
              <Wallet className="h-4 w-4 text-bronze" />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-ink tabular-nums">
              {data ? formatPeso(data.metrics.monthlyConfirmedRevenue) : "—"}
            </p>
            <p className="mt-1 text-xs text-ink/55">
              Confirmed bookings this month (PHP)
            </p>
          </div>
        </section>

        {/* VIEW SWITCHER: QUEUE vs SCHEDULE CALENDAR */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-ink/15 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveView("queue")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                activeView === "queue"
                  ? "bg-ink text-white"
                  : "text-ink/70 hover:text-ink"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Bookings Queue
            </button>
            <button
              type="button"
              onClick={() => setActiveView("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                activeView === "calendar"
                  ? "bg-ink text-white"
                  : "text-ink/70 hover:text-ink"
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              Schedule Calendar
            </button>
          </div>
          <p className="text-xs text-ink/55">
            Switch between table verification and visual schedule editing.
          </p>
        </div>

        {/* SCHEDULE CALENDAR VIEW */}
        {activeView === "calendar" && data && (
          <AdminCalendar
            bookings={data.bookings}
            blockedSlots={data.blockedSlots}
            onInspectBooking={openEditModal}
            onDeleteBlock={handleDeleteBlock}
            onQuickBlockDate={(iso) => {
              setBlockDate(iso);
              document
                .getElementById("slot-blocker")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
        )}

        {/* BOOKINGS QUEUE TABLE */}
        {activeView === "queue" && (
          <section className="rounded-2xl border border-ink/15 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-beige px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  Bookings Queue
                </h2>
                <p className="text-xs text-ink/55">
                  Overdue unpaid holds auto-expire on load and release their slots.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {FILTER_TABS.map((tab) => {
                  const active = statusFilter === tab.key;
                  const count = data?.countsByStatus[tab.key] ?? 0;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStatusFilter(tab.key)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "border-ink bg-ink text-white"
                          : "border-ink/15 bg-canvas text-ink/75 hover:border-ink/40"
                      }`}
                    >
                      {tab.label}
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-beige text-ink"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="overflow-x-auto">
              {loading && !data ? (
                <div className="p-10 text-center text-sm text-ink/60 inline-flex w-full items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading bookings...
                </div>
              ) : visibleBookings.length === 0 ? (
                <div className="p-10 text-center text-sm text-ink/55">
                  No bookings in this filter yet.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-beige bg-canvas/80 text-[11px] font-bold uppercase tracking-wider text-ink/55">
                      <th className="px-4 py-3">Ref ID &amp; Status</th>
                      <th className="px-4 py-3">Client</th>
                      <th className="px-4 py-3">Schedule</th>
                      <th className="px-4 py-3">Tier &amp; Total</th>
                      <th className="px-4 py-3">Payment Proof &amp; Receipt</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-beige text-sm">
                    {visibleBookings.map((b) => {
                      const endTime = computeEndTime(b.start_time, b.duration_hours);
                      const tier = RATE_TIERS[b.tier];
                      const busy = actionId === b.id;

                      return (
                        <tr key={b.id} className="hover:bg-canvas/50 transition-colors">
                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <div className="font-mono text-xs font-bold text-ink">
                              {b.reference_code}
                            </div>
                            <div className="mt-1.5">
                              <StatusBadge status={b.status} />
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-top">
                            <p className="font-semibold text-ink">{b.client_name}</p>
                            <p className="text-xs text-ink/65 tabular-nums">
                              {b.client_phone}
                            </p>
                            <p className="text-xs text-ink/55">FB: {b.client_fb}</p>
                            {b.notes && (
                              <p className="mt-1 text-[11px] text-ink/60 italic max-w-[200px]">
                                &ldquo;{b.notes}&rdquo;
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <p className="font-semibold text-ink">
                              {formatDateReadable(b.booking_date)}
                            </p>
                            <p className="text-xs text-ink/70 tabular-nums">
                              {formatTime12h(b.start_time)} – {formatTime12h(endTime)} (
                              {b.duration_hours}h)
                            </p>
                            <p className="text-[11px] text-bronze-hover font-medium mt-0.5">
                              {b.purpose}
                            </p>
                          </td>

                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <p className="font-display font-bold text-ink tabular-nums">
                              {formatPeso(b.total_amount)}
                            </p>
                            <p className="text-xs text-ink/60">{tier.shortName}</p>
                          </td>

                          <td className="px-4 py-3.5 align-top whitespace-nowrap space-y-1.5">
                            {b.payment_screenshot ? (
                              <button
                                type="button"
                                onClick={() => setLightboxUrl(b.payment_screenshot)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                                View Screenshot
                              </button>
                            ) : (
                              <span className="block text-[11px] text-ink/40">
                                No screenshot uploaded
                              </span>
                            )}

                            {b.payment_ref_no && (
                              <span className="block w-fit rounded bg-beige px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                                {b.payment_ref_no}
                              </span>
                            )}

                            {b.status === "PENDING_PAYMENT" && (
                              <div>
                                <CountdownTimer
                                  deadlineISO={b.payment_deadline}
                                  compact
                                  onExpire={fetchDashboard}
                                />
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {b.status === "PENDING_PAYMENT" && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleBookingAction(b.id, "CONFIRM")}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Confirm
                                </button>
                              )}
                              {(b.status === "PENDING_PAYMENT" ||
                                b.status === "CONFIRMED") && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(b)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-ink/15 bg-canvas px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-beige transition-colors"
                                    title="Reschedule / Edit"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleBookingAction(b.id, "CANCEL")}
                                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50 transition-colors"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Cancel
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        )}

        {/* MANUAL & RECURRING SLOT BLOCKER */}
        <section
          id="slot-blocker"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <form
            onSubmit={handleCreateBlock}
            className="lg:col-span-5 rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2">
              <CalendarOff className="h-5 w-5 text-bronze" />
              <h2 className="font-display text-lg font-bold text-ink">
                Manual &amp; Recurring Slot Blocker
              </h2>
            </div>
            <p className="text-xs text-ink/60">
              Block dates and hours for DanzKids, DanzTeens, DanzVibe classes, or private
              events so public renters cannot book over them.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink/75 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  min={getManilaTodayISO()}
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className="w-full rounded-xl border border-ink/20 bg-canvas px-3 py-2 text-sm font-semibold text-ink tabular-nums focus:border-bronze focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink/75 mb-1">
                  Repeat Schedule
                </label>
                <select
                  value={repeatWeeks}
                  onChange={(e) => setRepeatWeeks(Number(e.target.value))}
                  className="w-full rounded-xl border border-ink/20 bg-canvas px-3 py-2 text-sm font-semibold text-ink focus:border-bronze focus:outline-none"
                >
                  <option value={1}>Just this date</option>
                  <option value={2}>Weekly (2 weeks)</option>
                  <option value={4}>Weekly (4 weeks)</option>
                  <option value={8}>Weekly (8 weeks)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink/75 mb-1">
                  Start Time
                </label>
                <select
                  value={blockStart}
                  onChange={(e) => setBlockStart(e.target.value)}
                  className="w-full rounded-xl border border-ink/20 bg-canvas px-3 py-2 text-sm font-semibold text-ink tabular-nums focus:border-bronze focus:outline-none"
                >
                  {boundaryTimes.slice(0, -1).map((t) => (
                    <option key={t} value={t}>
                      {formatTime12h(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink/75 mb-1">
                  End Time
                </label>
                <select
                  value={blockEnd}
                  onChange={(e) => setBlockEnd(e.target.value)}
                  className="w-full rounded-xl border border-ink/20 bg-canvas px-3 py-2 text-sm font-semibold text-ink tabular-nums focus:border-bronze focus:outline-none"
                >
                  {boundaryTimes.slice(1).map((t) => (
                    <option key={t} value={t}>
                      {formatTime12h(t)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink/75 mb-1">
                Reason / Class Name
              </label>
              <input
                type="text"
                required
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="e.g., DanzKids Weekly Class"
                className="w-full rounded-xl border border-ink/20 bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-bronze focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_BLOCK_REASONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBlockReason(preset)}
                    className="rounded-md bg-beige px-2 py-0.5 text-[11px] font-medium text-ink/80 hover:bg-beige-dark transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {blockError && (
              <p className="text-xs font-medium text-red-700">{blockError}</p>
            )}

            <button
              type="submit"
              disabled={savingBlock}
              className="w-full rounded-xl bg-ink py-2.5 text-sm font-semibold text-white hover:bg-ink/85 disabled:opacity-50 transition-colors"
            >
              {savingBlock
                ? "Blocking Slot..."
                : repeatWeeks > 1
                ? `Block ${repeatWeeks} Weekly Slots`
                : "Block Time Slot"}
            </button>
          </form>

          {/* Active Blocked Slots List */}
          <div className="lg:col-span-7 rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm">
            <h3 className="font-display text-base font-bold text-ink mb-4">
              Active Blocked Studio Slots ({data?.blockedSlots.length ?? 0})
            </h3>

            {!data || data.blockedSlots.length === 0 ? (
              <p className="text-sm text-ink/55 py-6 text-center">
                No manual blocks set. All open studio hours are bookable by clients.
              </p>
            ) : (
              <ul className="divide-y divide-beige max-h-[360px] overflow-y-auto pr-1">
                {data.blockedSlots.map((slot) => (
                  <li
                    key={slot.id}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">{slot.reason}</p>
                      <p className="text-xs text-ink/65 tabular-nums mt-0.5">
                        {formatDateReadable(slot.block_date)} ·{" "}
                        {formatTime12h(slot.start_time)} – {formatTime12h(slot.end_time)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteBlock(slot.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-ink/15 bg-canvas px-3 py-1.5 text-xs font-semibold text-ink/75 hover:border-red-300 hover:bg-red-50 hover:text-red-800 transition-colors shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Unblock
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* PAYMENT QR CODE MANAGER */}
        <section className="rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-ink flex items-center gap-2">
                <QrCode className="h-5 w-5 text-bronze" />
                Payment QR Codes (GCash &amp; BDO)
              </h2>
              <p className="text-xs text-ink/60 mt-0.5">
                Attach your studio&apos;s official GCash and BDO QR images here. Until
                uploaded, clients see clean labeled QR placeholders on the booking
                confirmation screen.
              </p>
            </div>
            {qrMessage && (
              <span className="text-xs font-semibold text-emerald-700">{qrMessage}</span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                {
                  key: "gcash" as const,
                  label: "GCash QR Code",
                  url: data?.qrSettings.gcashQrUrl ?? null,
                },
                {
                  key: "bdo" as const,
                  label: "BDO QR Code",
                  url: data?.qrSettings.bdoQrUrl ?? null,
                },
              ] as const
            ).map((item) => (
              <div
                key={item.key}
                className="rounded-xl border border-ink/15 bg-canvas p-4 flex items-center gap-4"
              >
                <div className="h-24 w-24 shrink-0 rounded-xl border border-ink/10 bg-white flex items-center justify-center overflow-hidden">
                  {item.url ? (
                    <img
                      src={item.url}
                      alt={item.label}
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <QrCode className="h-10 w-10 text-ink/35" />
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  <p className="text-sm font-bold text-ink">{item.label}</p>
                  <p className="text-xs text-ink/55">
                    {item.url ? "Live on payment screen" : "Showing placeholder"}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-ink/85 transition-colors">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleUploadQr(item.key, e)}
                        disabled={uploadingQr === item.key}
                        className="hidden"
                      />
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingQr === item.key
                        ? "Uploading..."
                        : item.url
                        ? "Replace QR"
                        : "Attach QR"}
                    </label>
                    {item.url && (
                      <button
                        type="button"
                        onClick={() => handleRemoveQr(item.key)}
                        className="rounded-lg border border-ink/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink/70 hover:text-red-700"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CURATED HERO PHOTOS MANAGER */}
        <section className="rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-ink flex items-center gap-2">
                <ImageIcon className="h-5 w-5 text-bronze" />
                Curated Hero Showcase Photos
              </h2>
              <p className="text-xs text-ink/60 mt-0.5">
                Replace any of the 6 featured studio photos shown in the homepage hero
                showcase. Changes go live immediately.
              </p>
            </div>
            {heroMessage && (
              <span className="text-xs font-semibold text-emerald-700">
                {heroMessage}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(data?.heroSlides ?? []).map((slide, idx) => {
              const draft = heroDrafts[idx] ?? {
                tag: slide.tag,
                caption: slide.caption,
              };
              const isDirty =
                draft.tag !== slide.tag || draft.caption !== slide.caption;

              return (
                <div
                  key={`hero-slot-${idx}`}
                  className="rounded-xl border border-ink/15 bg-canvas overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-beige">
                    <img
                      src={slide.src}
                      alt={slide.tag}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-ink/85 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-bronze-light" />
                      {draft.tag || `Slide #${idx + 1}`}
                    </span>
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-ink/50 mb-1">
                          Badge Title (Shown on Main Page)
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={draft.tag}
                          onChange={(e) =>
                            setHeroDrafts((prev) => ({
                              ...prev,
                              [idx]: { ...draft, tag: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-ink/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink focus:border-bronze focus:outline-none"
                          placeholder="e.g., DanzTeens & Rehearsals"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-ink/50 mb-1">
                          Description
                        </label>
                        <input
                          type="text"
                          maxLength={120}
                          value={draft.caption}
                          onChange={(e) =>
                            setHeroDrafts((prev) => ({
                              ...prev,
                              [idx]: { ...draft, caption: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-ink/15 bg-white px-2.5 py-1.5 text-xs text-ink/80 focus:border-bronze focus:outline-none"
                          placeholder="Short description of this photo"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={!isDirty || savingHeroTextIdx === idx}
                        onClick={() => handleSaveHeroText(idx)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-bronze px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-bronze-hover disabled:opacity-40 transition-colors"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingHeroTextIdx === idx ? "Saving..." : "Save"}
                      </button>

                      <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-ink/85 transition-colors">
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => handleUploadHeroSlide(idx, e)}
                          disabled={uploadingHeroIdx === idx}
                          className="hidden"
                        />
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingHeroIdx === idx ? "Uploading..." : "Photo"}
                      </label>

                      <button
                        type="button"
                        onClick={() => handleResetHeroSlide(idx)}
                        className="inline-flex items-center justify-center rounded-lg border border-ink/15 bg-white p-1.5 text-ink/65 hover:text-ink hover:bg-beige transition-colors"
                        title="Reset photo & text to default"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* DATA EXPORT & BACKUPS */}
        <section className="rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink flex items-center gap-2">
              <DatabaseBackup className="h-5 w-5 text-bronze" />
              Data Export &amp; Backups
            </h2>
            <p className="text-xs text-ink/60 mt-0.5 max-w-xl">
              Download your bookings &amp; blocked slots as an Excel / Google Sheets
              spreadsheet (CSV) for monthly accounting, or save a complete JSON backup
              snapshot anytime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="/api/admin/export?format=csv"
              className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-white hover:bg-ink/85 transition-colors"
            >
              <FileSpreadsheet className="h-4 w-4 text-bronze-light" />
              Export Bookings (CSV)
            </a>
            <a
              href="/api/admin/export?format=json"
              className="inline-flex items-center gap-2 rounded-xl border border-ink/20 bg-canvas px-4 py-2.5 text-xs font-semibold text-ink hover:bg-beige transition-colors"
            >
              <Download className="h-4 w-4 text-bronze" />
              Full Backup (JSON)
            </a>
          </div>
        </section>
      </main>

      {/* RECEIPT LIGHTBOX MODAL */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 backdrop-blur-sm p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-lg w-full rounded-2xl bg-white p-3 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute -top-3 -right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink text-white shadow"
              aria-label="Close receipt preview"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxUrl}
              alt="Client payment receipt"
              className="max-h-[75vh] w-full object-contain rounded-xl bg-canvas"
            />
          </div>
        </div>
      )}

      {/* INSPECT & RESCHEDULE BOOKING MODAL */}
      {editingBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 backdrop-blur-sm p-4"
          onClick={() => setEditingBooking(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-beige pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-ink">
                    {editingBooking.reference_code}
                  </span>
                  <StatusBadge status={editingBooking.status} />
                </div>
                <p className="text-xs text-ink/60 mt-1">
                  {editingBooking.client_name} · {editingBooking.client_phone} · FB:{" "}
                  {editingBooking.client_fb}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                className="rounded-lg p-1 text-ink/50 hover:bg-beige hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Uploaded Receipt Preview inside Modal */}
            {editingBooking.payment_screenshot && (
              <div className="rounded-xl border border-beige-dark bg-canvas p-3 flex items-center gap-3">
                <img
                  src={editingBooking.payment_screenshot}
                  alt="Receipt thumbnail"
                  className="h-16 w-16 rounded-lg object-cover border border-ink/10 cursor-pointer"
                  onClick={() => setLightboxUrl(editingBooking.payment_screenshot)}
                />
                <div className="flex-1 text-xs">
                  <p className="font-semibold text-ink">Uploaded Payment Screenshot</p>
                  {editingBooking.payment_ref_no && (
                    <p className="font-mono text-ink/70 mt-0.5">
                      Ref #: {editingBooking.payment_ref_no}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(editingBooking.payment_screenshot)}
                    className="mt-1 font-semibold text-bronze-hover hover:underline"
                  >
                    Open Full Size →
                  </button>
                </div>
              </div>
            )}

            {/* Quick Confirm / Cancel */}
            {editingBooking.status === "PENDING_PAYMENT" && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleBookingAction(editingBooking.id, "CONFIRM")}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Payment
                </button>
                <button
                  type="button"
                  onClick={() => handleBookingAction(editingBooking.id, "CANCEL")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  <XCircle className="h-4 w-4" />
                  Cancel
                </button>
              </div>
            )}

            {/* Reschedule Form */}
            <form onSubmit={handleRescheduleSave} className="space-y-3 border-t border-beige pt-4">
              <h4 className="font-display text-sm font-bold text-ink">
                Edit / Reschedule Session
              </h4>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink/70 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-xl border border-ink/20 bg-canvas px-3 py-2 text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink/70 mb-1">
                    Start Time
                  </label>
                  <select
                    value={editStart}
                    onChange={(e) => setEditStart(e.target.value)}
                    className="w-full rounded-xl border border-ink/20 bg-canvas px-3 py-2 text-sm font-semibold tabular-nums"
                  >
                    {startTimeOptions.map((t) => (
                      <option key={t} value={t}>
                        {formatTime12h(t)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink/70 mb-1">
                    Duration
                  </label>
                  <select
                    value={editDuration}
                    onChange={(e) => setEditDuration(Number(e.target.value))}
                    className="w-full rounded-xl border border-ink/20 bg-canvas px-3 py-2 text-sm font-semibold tabular-nums"
                  >
                    {[2, 3, 4, 5, 6, 7, 8].map((h) => (
                      <option key={h} value={h}>
                        {h} Hours
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink/70 mb-1">
                    Rate Tier
                  </label>
                  <select
                    value={editTier}
                    onChange={(e) => setEditTier(e.target.value as RateTier)}
                    className="w-full rounded-xl border border-ink/20 bg-canvas px-3 py-2 text-sm font-semibold"
                  >
                    <option value="NON_AC">Non-AC (₱250/hr)</option>
                    <option value="WITH_AC">With AC (₱400/hr)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-ink/70 bg-canvas rounded-lg px-3 py-2">
                <span>Updated Total</span>
                <strong className="font-display text-base text-ink tabular-nums">
                  {formatPeso(RATE_TIERS[editTier].pricePerHour * editDuration)}
                </strong>
              </div>

              {editError && (
                <p className="text-xs font-medium text-red-700">{editError}</p>
              )}

              <button
                type="submit"
                disabled={editSaving}
                className="w-full rounded-xl bg-ink py-2.5 text-sm font-semibold text-white hover:bg-ink/85 disabled:opacity-50"
              >
                {editSaving ? "Saving Changes..." : "Save Schedule Changes"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
