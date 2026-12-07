import { naira } from "@/lib/storm";

// Looks like a phone notification banner — text only, no icons.
export default function AlertBanner({ alert }) {
  const credit = alert.type === "c";
  return (
    <div className="flex items-center gap-3 rounded-[20px] border border-white/10 bg-[#1c1c24] px-3.5 py-3 md:rounded-[24px] md:px-4 md:py-3.5 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.6)]">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[11px] font-display text-[17px] md:h-11 md:w-11 md:rounded-[13px] md:text-xl font-extrabold text-night ${credit ? "bg-lime" : "bg-coral"}`}>₦</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-[11px] text-dim md:text-xs">
          <span>Bank alert</span>
          <span>
            {alert.day} {alert.month}
          </span>
        </div>
        <p className="text-[14px] font-semibold leading-tight md:text-base">
          {credit ? "Credit" : "Debit"}: <span className={credit ? "text-lime" : "text-coral"}>{naira(alert.amount)}</span>
        </p>
        <p className="truncate text-[12px] text-dim md:text-[13px]">
          {alert.memo} · Bal {naira(alert.balance)}
        </p>
      </div>
    </div>
  );
}
