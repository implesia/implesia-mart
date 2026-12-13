"use client";

import {
  nidCheckBadgeModel,
  type NidCheckDetailsView,
  type NidCheckStatus,
} from "@/lib/dropshipper/nid-check";
import { useI18n } from "@/lib/i18n/provider";

type AdminNidCheckBadgeProps = {
  status: NidCheckStatus | null;
  details: NidCheckDetailsView | null;
};

/** Soft-check badge for the partner KYC status. Approval actions stay unchanged. */
export function AdminNidCheckBadge({ status, details }: AdminNidCheckBadgeProps) {
  const { locale } = useI18n();
  const model = nidCheckBadgeModel(status, details, locale === "en" ? "en" : "bn");
  return (
    <span className="inline-flex max-w-full flex-col items-start gap-1 align-middle">
      <span className={model.badgeClass}>{model.label}</span>
      {model.lines.length > 0 ? (
        <details className="max-w-xs text-[11px] text-slate-600">
          <summary className="cursor-pointer font-semibold text-slate-700">
            {model.detailsSummary}
          </summary>
          <ul className="mt-1 space-y-0.5">
            {model.lines.map((line) => (
              <li key={line.label}>
                <span className="font-semibold">{line.label}: </span>
                {line.value}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </span>
  );
}
