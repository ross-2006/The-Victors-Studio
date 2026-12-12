"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  MessageCircle,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  Sparkles,
  QrCode,
  Upload,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { BookingRow, QrSettings } from "@/lib/db";
import { RATE_TIERS, STUDIO } from "@/lib/constants";
import {
  computeEndTime,
  formatDateReadable,
  formatPeso,
  formatTime12h,
} from "@/lib/time";
import { CountdownTimer } from "./CountdownTimer";
import { StatusBadge } from "./StatusBadge";
import { compressImageForUpload } from "@/lib/imageCompress";

interface PaymentConfirmationProps {
  booking: BookingRow;
  onBookingUpdated?: (updated: BookingRow) => void;
  onBookAnother?: () => void;
  showTrackLink?: boolean;
}

function QrBox({
  label,
  qrUrl,
  accentClass,
}: {
  label: string;
  qrUrl: string | null;
  accentClass: string;
}) {
  if (qrUrl) {
    return (
      <div className="mt-3 flex flex-col items-center rounded-xl border border-ink/10 bg-white p-3">
        <img
          src={qrUrl}
          alt={`${label} QR Code`}
          className="h-40 w-40 object-contain rounded-lg"
        />
        <span className="mt-2 text-[11px] font-medium text-ink/60">
          Scan with your {label} app
        </span>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-col items-center justify-center rounded-xl border border-dashed border-ink/25 bg-white/80 p-4 text-center">
      <div
        className={`flex h-24 w-24 items-center justify-center rounded-xl border border-ink/10 ${accentClass}`}
      >
        <QrCode className="h-12 w-12 text-ink/70" />
      </div>
      <p className="mt-2.5 text-xs font-semibold text-ink">{label} QR Placeholder</p>
      <p className="mt-0.5 text-[11px] text-ink/55 max-w-[190px]">
        Studio owner can attach the live {label} QR code from the Admin Dashboard.
      </p>
    </div>
  );
}

export function PaymentConfirmation({
  booking,
  onBookingUpdated,
  onBookAnother,
  showTrackLink = true,
}: PaymentConfirmationProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [paymentRef, setPaymentRef] = useState(booking.payment_ref_no ?? "");
  const [savingRef, setSavingRef] = useState(false);
  const [refMessage, setRefMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [qrSettings, setQrSettings] = useState<QrSettings>({
    gcashQrUrl: null,
    bdoQrUrl: null,
  });

  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptMessage, setReceiptMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/qr", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data) setQrSettings(data);
      })
      .catch(() => {});
  }, []);

  const endTime = computeEndTime(booking.start_time, booking.duration_hours);
  const tierInfo = RATE_TIERS[booking.tier];

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback
    }
  }

  async function handleSavePaymentRef(e: React.FormEvent) {
    e.preventDefault();
    setRefMessage(null);
    if (!paymentRef.trim()) {
      setRefMessage({
        type: "error",
        text: "Please enter your GCash or BDO reference number.",
      });
      return;
    }

    setSavingRef(true);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(booking.reference_code)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ payment_ref_no: paymentRef.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setRefMessage({
          type: "error",
          text: data.error || "Could not save reference number.",
        });
      } else {
        onBookingUpdated?.(data.booking);
        setRefMessage({
          type: "success",
          text: "Reference number saved! The studio owner will verify your payment shortly.",
        });
      }
    } catch {
      setRefMessage({
        type: "error",
        text: "Network error. Please try again.",
      });
    } finally {
      setSavingRef(false);
    }
  }

  async function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptMessage(null);
    setUploadingReceipt(true);

    try {
      const optimized = await compressImageForUpload(file, {
        maxDimension: 1200,
        quality: 0.82,
      });
      const formData = new FormData();
      formData.append("file", optimized);

      const res = await fetch(
        `/api/bookings/${encodeURIComponent(booking.reference_code)}/screenshot`,
        {
          method: "POST",
          body: formData,
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setReceiptMessage({
          type: "error",
          text: data.error || "Failed to upload screenshot.",
        });
      } else {
        onBookingUpdated?.(data.booking);
        setReceiptMessage({
          type: "success",
          text: "Payment screenshot uploaded! The studio owner can now inspect it directly in the admin dashboard.",
        });
      }
    } catch {
      setReceiptMessage({
        type: "error",
        text: "Network error while uploading screenshot.",
      });
    } finally {
      setUploadingReceipt(false);
      e.target.value = "";
    }
  }

  const prefilledMessage = `Hi The Victors Studio! Here is my payment screenshot for Booking Ref: ${booking.reference_code} (${booking.client_name}, ${formatDateReadable(booking.booking_date)}, ${formatTime12h(booking.start_time)}–${formatTime12h(endTime)}, ${tierInfo.shortName}, ${formatPeso(booking.total_amount)}).${
    booking.payment_ref_no ? ` Payment Ref #: ${booking.payment_ref_no}` : ""
  }`;

  const smsHref = `sms:${STUDIO.contact.primaryPhoneRaw}?body=${encodeURIComponent(
    prefilledMessage
  )}`;
  const messengerHref = `${STUDIO.contact.messengerUrl}?text=${encodeURIComponent(
    prefilledMessage
  )}`;

  return (
    <div className="rounded-2xl border border-ink/15 bg-white shadow-sm overflow-hidden">
      {/* Top Banner */}
      <div className="bg-ink text-white px-5 py-5 sm:px-7 sm:py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-2">
            <StatusBadge status={booking.status} />
            <span className="text-xs text-white/60">Manual Payment Verification</span>
          </div>
          <p className="text-xs uppercase tracking-wider text-white/60">
            Booking Reference ID
          </p>
          <div className="mt-1 flex items-center gap-2.5">
            <span className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
              {booking.reference_code}
            </span>
            <button
              type="button"
              onClick={() => copyText("ref", booking.reference_code)}
              className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20 transition-colors"
            >
              {copiedKey === "ref" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>

        {booking.status === "PENDING_PAYMENT" && (
          <div className="shrink-0">
            <CountdownTimer deadlineISO={booking.payment_deadline} />
          </div>
        )}
      </div>

      <div className="p-5 sm:p-7 space-y-6">
        {/* Status Explanation Banner */}
        {booking.status === "CONFIRMED" && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">Payment verified — your slot is locked!</p>
              <p className="text-emerald-900/80 mt-0.5">
                See you at {STUDIO.address.line1}, {STUDIO.address.line2}. Please arrive
                5–10 minutes before your session.
              </p>
            </div>
          </div>
        )}

        {booking.status === "EXPIRED" && (
          <div className="flex items-start gap-3 rounded-xl border border-stone-300 bg-stone-100 p-4 text-stone-800">
            <AlertTriangle className="h-5 w-5 text-stone-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">This booking hold has expired.</p>
              <p className="text-stone-600 mt-0.5">
                Unpaid bookings after 4 hours are automatically released so other dancers
                can reserve the slot. You can book a new time slot anytime.
              </p>
            </div>
          </div>
        )}

        {booking.status === "CANCELLED" && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
            <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">This booking was cancelled.</p>
              <p className="text-red-800/80 mt-0.5">
                The time slot has been released. Contact us at {STUDIO.contact.primaryPhone}{" "}
                if you have any questions.
              </p>
            </div>
          </div>
        )}

        {/* Booking Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-beige-dark bg-canvas p-4">
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink/50">
              Date
            </span>
            <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Calendar className="h-3.5 w-3.5 text-bronze" />
              {formatDateReadable(booking.booking_date)}
            </span>
          </div>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink/50">
              Time &amp; Duration
            </span>
            <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-ink tabular-nums">
              <Clock className="h-3.5 w-3.5 text-bronze" />
              {formatTime12h(booking.start_time)} – {formatTime12h(endTime)} (
              {booking.duration_hours}h)
            </span>
          </div>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink/50">
              Tier &amp; Purpose
            </span>
            <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Sparkles className="h-3.5 w-3.5 text-bronze" />
              {tierInfo.shortName} · {booking.purpose}
            </span>
          </div>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink/50">
              Total Amount
            </span>
            <span className="mt-1 block font-display text-xl font-extrabold text-ink tabular-nums">
              {formatPeso(booking.total_amount)}
            </span>
          </div>
        </div>

        {/* Client Info Row */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-ink/65">
          <span>
            <strong className="text-ink">Client:</strong> {booking.client_name}
          </span>
          <span>
            <strong className="text-ink">Mobile:</strong>{" "}
            <span className="tabular-nums">{booking.client_phone}</span>
          </span>
          <span>
            <strong className="text-ink">Messenger:</strong> {booking.client_fb}
          </span>
          {booking.payment_ref_no && (
            <span>
              <strong className="text-ink">Submitted Ref #:</strong>{" "}
              <span className="font-mono text-ink">{booking.payment_ref_no}</span>
            </span>
          )}
        </div>

        {/* Payment Instructions (only when pending) */}
        {booking.status === "PENDING_PAYMENT" && (
          <div className="space-y-5 border-t border-beige pt-6">
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                Step 1: Pay via GCash or BDO Within 4 Hours
              </h3>
              <p className="text-sm text-ink/65 mt-1">
                Scan the QR code or copy the account number below to transfer{" "}
                <strong className="text-ink tabular-nums">
                  {formatPeso(booking.total_amount)}
                </strong>
                .
              </p>
            </div>

            {/* GCash & BDO Cards with QR Codes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* GCash */}
              <div className="rounded-xl border border-ink/15 bg-canvas p-4 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded bg-ink px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      GCash
                    </span>
                    <p className="mt-2 font-mono text-lg font-bold text-ink tabular-nums">
                      {STUDIO.payment.gcashNumber}
                    </p>
                    <p className="text-xs text-ink/60">
                      {STUDIO.payment.gcashAccountName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText("gcash", STUDIO.payment.gcashRaw)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-ink/20 bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-beige transition-colors shrink-0"
                  >
                    {copiedKey === "gcash" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>

                <QrBox
                  label="GCash"
                  qrUrl={qrSettings.gcashQrUrl}
                  accentClass="bg-canvas"
                />
              </div>

              {/* BDO */}
              <div className="rounded-xl border border-ink/15 bg-canvas p-4 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded bg-bronze px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      BDO Bank Transfer
                    </span>
                    <p className="mt-2 font-mono text-lg font-bold text-ink tabular-nums">
                      {STUDIO.payment.bdoNumber}
                    </p>
                    <p className="text-xs text-ink/60">
                      {STUDIO.payment.bdoAccountName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText("bdo", STUDIO.payment.bdoRaw)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-ink/20 bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-beige transition-colors shrink-0"
                  >
                    {copiedKey === "bdo" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>

                <QrBox
                  label="BDO"
                  qrUrl={qrSettings.bdoQrUrl}
                  accentClass="bg-beige/60"
                />
              </div>
            </div>

            {/* Step 2: Upload Payment Screenshot directly for Admin */}
            <div className="rounded-xl border border-ink/15 bg-canvas p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold text-ink flex items-center gap-1.5">
                    <ImageIcon className="h-4 w-4 text-bronze" />
                    Step 2: Upload Payment Screenshot (Recommended)
                  </h4>
                  <p className="text-xs text-ink/60 mt-0.5">
                    Attach your GCash or BDO receipt here so the studio owner can verify
                    it immediately in the Admin Dashboard.
                  </p>
                </div>
                {booking.payment_screenshot && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    Screenshot Attached
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                {booking.payment_screenshot && (
                  <a
                    href={booking.payment_screenshot}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 group relative overflow-hidden rounded-xl border border-ink/15 bg-white"
                  >
                    <img
                      src={booking.payment_screenshot}
                      alt="Uploaded payment receipt"
                      className="h-24 w-24 object-cover group-hover:opacity-90 transition-opacity"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-ink/75 py-0.5 text-center text-[10px] font-semibold text-white">
                      View Full
                    </span>
                  </a>
                )}

                <label className="flex-1 w-full cursor-pointer rounded-xl border-2 border-dashed border-ink/20 bg-white px-4 py-4 text-center hover:border-bronze hover:bg-beige/25 transition-colors">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleReceiptUpload}
                    disabled={uploadingReceipt}
                    className="hidden"
                  />
                  <div className="flex flex-col items-center gap-1.5">
                    {uploadingReceipt ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin text-bronze" />
                        <span className="text-xs font-semibold text-ink">
                          Uploading screenshot...
                        </span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-5 w-5 text-bronze" />
                        <span className="text-xs font-semibold text-ink">
                          {booking.payment_screenshot
                            ? "Click to replace payment screenshot"
                            : "Tap to upload GCash / BDO receipt screenshot"}
                        </span>
                        <span className="text-[11px] text-ink/50">
                          JPG, PNG, or WEBP · Max 5 MB
                        </span>
                      </>
                    )}
                  </div>
                </label>
              </div>

              {receiptMessage && (
                <p
                  className={`text-xs font-medium ${
                    receiptMessage.type === "success"
                      ? "text-emerald-700"
                      : "text-red-700"
                  }`}
                >
                  {receiptMessage.text}
                </p>
              )}
            </div>

            {/* Submit Payment Ref # */}
            <form
              onSubmit={handleSavePaymentRef}
              className="rounded-xl border border-beige-dark bg-beige/40 p-4 space-y-3"
            >
              <label
                htmlFor="payment_ref_no"
                className="block text-sm font-semibold text-ink"
              >
                GCash / BDO Reference Number (Optional)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="payment_ref_no"
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="e.g., GCASH 9028 4172 301"
                  className="flex-1 rounded-lg border border-ink/20 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-bronze focus:outline-none focus:ring-2 focus:ring-bronze/20"
                />
                <button
                  type="submit"
                  disabled={savingRef}
                  className="rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink/85 disabled:opacity-50 transition-colors shrink-0"
                >
                  {savingRef ? "Saving..." : "Submit Ref #"}
                </button>
              </div>
              {refMessage && (
                <p
                  className={`text-xs font-medium ${
                    refMessage.type === "success" ? "text-emerald-700" : "text-red-700"
                  }`}
                >
                  {refMessage.text}
                </p>
              )}
            </form>

            {/* Pre-filled Messenger & SMS Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={messengerHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-bronze px-5 py-3 text-sm font-semibold text-white hover:bg-bronze-hover transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                Also Send via Messenger
              </a>
              <a
                href={smsHref}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-ink bg-white px-5 py-3 text-sm font-semibold text-ink hover:bg-beige transition-colors"
              >
                <Smartphone className="h-4 w-4" />
                Send via SMS ({STUDIO.contact.primaryPhone})
              </a>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-beige pt-4">
          {showTrackLink ? (
            <Link
              href={`/track?ref=${encodeURIComponent(booking.reference_code)}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-bronze-hover hover:text-ink transition-colors"
            >
              Open Live Status Tracker
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <span />
          )}

          {onBookAnother && (
            <button
              type="button"
              onClick={onBookAnother}
              className="text-sm font-semibold text-ink/70 hover:text-ink underline underline-offset-4"
            >
              Book Another Slot
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
