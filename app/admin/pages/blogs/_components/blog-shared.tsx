"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { cn } from "@/lib/utils";

import { AdminFormModal, type AdminFormModalSize } from "../../../_components/admin-form-modal";
import {
  adminButtonClass,
  adminFieldClass,
  AdminPageHeader,
  FieldError,
  FieldLabel,
  VisibilityBadge,
} from "../../../_components/admin-ui";
import { findCmsPage } from "../../../_config/cms";
import { useI18n } from "@/lib/i18n/provider";

export function useBlogNav() {
  const pathname = usePathname();
  const router = useRouter();
  return { pathname, router };
}

export function setBlogQuery(
  router: ReturnType<typeof useRouter>,
  pathname: string,
  key: "edit" | "post",
  value: string | null,
) {
  const next = new URLSearchParams(
    typeof window === "undefined" ? "" : window.location.search,
  );
  if (value) next.set(key, value);
  else next.delete(key);
  const query = next.toString();
  router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
}

export function BlogHeader({
  sectionId,
  title,
  description,
  editLabel,
  onEdit,
  editRef,
  viewHref = "/blogs",
}: {
  sectionId: string;
  title: string;
  description: string;
  editLabel: string;
  onEdit: () => void;
  editRef?: RefObject<HTMLButtonElement | null>;
  viewHref?: string;
}) {
  const { tx } = useI18n();
  const page = findCmsPage("blogs");
  return (
    <div>
      <nav
        aria-label={tx("Breadcrumb")}
        className="mb-3 flex flex-wrap items-center gap-1 text-sm text-neutral-500"
      >
        <Link href="/admin/pages/blogs" className="font-medium hover:text-neutral-950">
          {tx("Blog")}
        </Link>
        <MaterialIcon name="chevron_right" className="text-[16px] text-neutral-300" />
        <span className="font-medium text-neutral-950">{title}</span>
      </nav>
      {page ? (
        <div
          className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label={tx("Blog sections")}
        >
          {page.sections.map((section) => {
            const active = section.id === sectionId;
            return (
              <Link
                key={section.id}
                href={`${page.href}/${section.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium transition-colors sm:h-9 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  active
                    ? "bg-neutral-950 text-white shadow-2xs"
                    : "bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50 hover:text-neutral-950",
                )}
              >
                {tx(section.label)}
              </Link>
            );
          })}
        </div>
      ) : null}
      <AdminPageHeader
        title={title}
        description={description}
        action={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <a
              href={viewHref}
              target="_blank"
              rel="noreferrer"
              className={cn(adminButtonClass.secondary, "flex-1 justify-center sm:flex-none")}
            >
              {tx("View on site")}
              <MaterialIcon name="open_in_new" className="text-[17px]" />
            </a>
            <button
              ref={editRef}
              type="button"
              onClick={onEdit}
              className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
            >
              <MaterialIcon name={editLabel.startsWith("Add") ? "add" : "edit"} className="text-[17px]" />
              {editLabel}
            </button>
          </div>
        }
      />
    </div>
  );
}

export function useReturnFocus(editing: boolean) {
  const focusEdit = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  useEffect(() => {
    if (editing || !returnFocus.current) return;
    returnFocus.current = false;
    focusEdit.current?.focus();
  }, [editing]);

  return {
    focusEdit,
    markReturn: () => {
      returnFocus.current = true;
    },
  };
}

export function BlogCard({
  headingId,
  title,
  description,
  active,
  empty,
  emptyTitle,
  emptyBody,
  children,
}: {
  headingId: string;
  title: string;
  description: string;
  active?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  emptyBody?: string;
  children?: ReactNode;
}) {
  return (
    <section
      aria-labelledby={headingId}
      className="overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200/90"
    >
      <div className="border-b border-neutral-100 px-4 py-3 sm:px-5">
        <h2
          id={headingId}
          className="flex flex-wrap items-center gap-2 text-sm font-semibold text-neutral-950"
        >
          {title}
          {active === undefined ? null : <VisibilityBadge active={active} />}
        </h2>
        <p className="mt-1 text-sm text-neutral-500">{description}</p>
      </div>
      {empty ? (
        <div className="px-4 py-12 text-center">
          <p className="text-sm font-semibold text-neutral-950">{emptyTitle}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-neutral-500">{emptyBody}</p>
        </div>
      ) : (
        <div className={cn("bg-admin-canvas p-4 sm:p-5", active === false && "opacity-45")}>
          {children}
        </div>
      )}
    </section>
  );
}

export function BlogModal({
  titleId,
  title,
  description,
  size = "md",
  saving,
  saveLabel = "Save changes",
  formError,
  announce,
  onClose,
  onSave,
  children,
}: {
  titleId: string;
  title: string;
  description: string;
  size?: AdminFormModalSize;
  saving: boolean;
  saveLabel?: string;
  /** A problem that belongs to no field (network, sign-in, server), kept in view by the buttons. */
  formError?: string;
  /** Screen-reader summary of a failed save, spoken once; it is not shown. */
  announce?: string;
  onClose: () => void;
  onSave: () => void;
  children: ReactNode;
}) {
  const { tx } = useI18n();
  return (
    <AdminFormModal titleId={titleId} size={size}>
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-semibold text-neutral-950">
            {title}
          </h2>
          <p className="mt-1 text-sm text-neutral-500">{description}</p>
        </div>
        <button
          type="button"
          data-form-dismiss=""
          aria-label={tx("Close")}
          title={tx("Close")}
          onClick={onClose}
          className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <MaterialIcon name="close" className="text-[20px]" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
      {announce !== undefined ? (
        <p role="status" aria-live="polite" className="sr-only">
          {announce}
        </p>
      ) : null}
      {formError ? (
        <p
          role="alert"
          data-testid="form-error"
          className="shrink-0 border-t border-red-100 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800 sm:px-5"
        >
          {formError}
        </p>
      ) : null}
      <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-neutral-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
        <button
          type="button"
          data-form-dismiss=""
          onClick={onClose}
          className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
        >
          {tx("Cancel")}
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
        >
          {saving ? tx("Saving…") : saveLabel}
        </button>
      </div>
    </AdminFormModal>
  );
}

export function Labeled({
  id,
  label,
  required,
  value,
  placeholder,
  invalid,
  error,
  onChange,
  multiline,
  maxLength,
}: {
  id: string;
  label: string;
  maxLength?: number;
  required?: boolean;
  value: string;
  placeholder?: string;
  invalid?: boolean;
  /** The message shown under the field. Marks it invalid and ties the message to it. */
  error?: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  const isInvalid = invalid || Boolean(error);
  const errorId = error ? `${id}-error` : undefined;
  const className = cn(
    adminFieldClass,
    isInvalid && "border-red-600",
    multiline && "h-auto py-3",
  );
  return (
    <div>
      <FieldLabel htmlFor={id}>
        {label}
        {required ? " *" : ""}
      </FieldLabel>
      {multiline ? (
        <textarea
          id={id}
          rows={3}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={isInvalid || undefined}
          aria-describedby={errorId}
          onChange={(event) => onChange(event.target.value)}
          className={className}
        />
      ) : (
        <input
          id={id}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={isInvalid || undefined}
          aria-describedby={errorId}
          onChange={(event) => onChange(event.target.value)}
          className={className}
        />
      )}
      <InlineError id={errorId} message={error} />
    </div>
  );
}

/** The message under one invalid field. The field points at it with `aria-describedby`. */
export function InlineError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-xs text-red-700">
      {message}
    </p>
  );
}

export function ItemToolbar({
  index,
  total,
  noun,
  onMove,
  onRemove,
}: {
  index: number;
  total: number;
  noun: string;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  const number = index + 1;
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <p className="text-sm font-medium text-neutral-950">
        {noun} {number}
      </p>
      <div className="flex items-center">
        <IconButton
          label={`Move ${noun.toLowerCase()} ${number} earlier`}
          icon="arrow_upward"
          disabled={index === 0}
          onClick={() => onMove(-1)}
        />
        <IconButton
          label={`Move ${noun.toLowerCase()} ${number} later`}
          icon="arrow_downward"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
        />
        <IconButton
          label={`Remove ${noun.toLowerCase()} ${number}`}
          icon="delete"
          danger
          onClick={onRemove}
        />
      </div>
    </div>
  );
}

function IconButton({
  label,
  icon,
  onClick,
  danger,
  disabled,
}: {
  label: string;
  icon: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-9 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-30",
        danger && "hover:bg-red-50 hover:text-red-600",
      )}
    >
      <MaterialIcon name={icon} className="text-[18px]" />
    </button>
  );
}

export function VisibilitySwitch({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (active: boolean) => void;
}) {
  const { tx } = useI18n();
  return (
    <div className="mt-3 flex items-center justify-between gap-3">
      <span className="text-sm text-neutral-600">
        {checked ? tx("Visible on the website") : tx("Hidden from the website")}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          checked ? "bg-primary" : "bg-neutral-300",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-5 rounded-full bg-white transition-all",
            checked ? "left-5" : "left-0.5",
          )}
        />
      </button>
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  return <FieldError message={message} />;
}
