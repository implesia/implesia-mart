"use client";

import { useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { adminButtonClass } from "@/app/admin/_components/admin-ui";
import { isDropshippingHref, type HeaderAdmin } from "@/lib/header-view";
import type { FooterAdmin } from "@/lib/footer-view";
import { useI18n } from "@/lib/i18n/provider";
import {
  addDropshippingLinkToFooter,
  undoDropshippingLinkFromFooter,
} from "@/lib/mart-api/footer";
import {
  addDropshippingLinkToHeader,
  undoDropshippingLinkFromHeader,
} from "@/lib/mart-api/header";
import { MartApiError } from "@/lib/mart-api/products";

type HeaderProps = {
  surface: "header";
  current: HeaderAdmin;
  onUpdated: (next: HeaderAdmin, notice: string) => void;
};

type FooterProps = {
  surface: "footer";
  current: FooterAdmin;
  onUpdated: (next: FooterAdmin, notice: string) => void;
};

type Props = HeaderProps | FooterProps;

export function DropshippingMenuQuickAdd(props: Props) {
  const { tx, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [undoState, setUndoState] = useState<{ wasDefault: boolean } | null>(null);

  const existingMatch = (() => {
    if (props.surface === "header") {
      const found = props.current.items.find((item) => isDropshippingHref(item.href));
      return found ? { label: found.label, enabled: found.enabled } : null;
    }
    for (const sec of props.current.sections) {
      const found = sec.links.find((lnk) => isDropshippingHref(lnk.href));
      if (found) return { label: found.label, enabled: found.enabled && sec.enabled };
    }
    const inLegal = props.current.legalLinks.find((lnk) => isDropshippingHref(lnk.href));
    return inLegal ? { label: inLegal.label, enabled: inLegal.enabled } : null;
  })();

  async function handleAdd() {
    setBusy(true);
    setError("");
    try {
      const defaultLabel = locale === "bn" ? "ড্রপশিপিং" : "Dropshipping";
      if (props.surface === "header") {
        const res = await addDropshippingLinkToHeader(defaultLabel);
        if (res.added) {
          setUndoState({ wasDefault: res.wasDefault });
          props.onUpdated(
            res.header,
            tx("Dropshipping link appended to the header and mobile menu."),
          );
        } else {
          props.onUpdated(
            res.header,
            tx("Dropshipping link is already present in this menu — nothing changed."),
          );
        }
      } else {
        const res = await addDropshippingLinkToFooter(defaultLabel);
        if (res.added) {
          setUndoState({ wasDefault: res.wasDefault });
          props.onUpdated(
            res.footer,
            tx("Dropshipping link appended to the footer without changing saved items."),
          );
        } else {
          props.onUpdated(
            res.footer,
            tx("Dropshipping link is already present in this menu — nothing changed."),
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof MartApiError
          ? err.message
          : tx("Could not add the Dropshipping link."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    if (!undoState) return;
    setBusy(true);
    setError("");
    try {
      if (props.surface === "header") {
        const restored = await undoDropshippingLinkFromHeader(undoState.wasDefault);
        setUndoState(null);
        props.onUpdated(restored, tx("Dropshipping link addition undone."));
      } else {
        const restored = await undoDropshippingLinkFromFooter(undoState.wasDefault);
        setUndoState(null);
        props.onUpdated(restored, tx("Dropshipping link addition undone."));
      }
    } catch (err) {
      setError(
        err instanceof MartApiError
          ? err.message
          : tx("Could not undo the Dropshipping link change."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-teal-200/80 bg-teal-50/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <MaterialIcon name="storefront" className="text-[18px] text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">
              {tx("Dropshipping Menu Link")}
            </h3>
            {existingMatch ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                <MaterialIcon name="check_circle" className="text-[14px]" />
                {tx("Already in menu")} ({existingMatch.label})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                <MaterialIcon name="info" className="text-[14px]" />
                {tx("Missing from saved menu")}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            {props.surface === "header"
              ? tx(
                  "Appends /dropshipping to the saved desktop header and mobile menu without replacing or reordering existing links.",
                )
              : tx(
                  "Appends /dropshipping to the saved footer without replacing or reordering existing sections or links.",
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {undoState ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleUndo}
              className={adminButtonClass.secondary}
            >
              <MaterialIcon name="undo" className="text-[16px]" />
              {tx("Undo")}
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy || Boolean(existingMatch)}
            onClick={handleAdd}
            className={adminButtonClass.primary}
          >
            <MaterialIcon name="add_link" className="text-[16px]" />
            {busy ? tx("Updating...") : tx("Add Dropshipping link")}
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-2 text-xs font-medium text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
