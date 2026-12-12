import { BookingStatus } from "@/lib/constants";

const STATUS_STYLES: Record<
  BookingStatus,
  { label: string; className: string; dot: string }
> = {
  PENDING_PAYMENT: {
    label: "Pending Payment",
    className: "bg-amber-50 text-amber-900 border-amber-300/80",
    dot: "bg-amber-500",
  },
  CONFIRMED: {
    label: "Confirmed",
    className: "bg-emerald-50 text-emerald-900 border-emerald-300/80",
    dot: "bg-emerald-600",
  },
  EXPIRED: {
    label: "Expired",
    className: "bg-stone-100 text-stone-700 border-stone-300/80",
    dot: "bg-stone-500",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-red-50 text-red-800 border-red-200",
    dot: "bg-red-600",
  },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const cfg = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
