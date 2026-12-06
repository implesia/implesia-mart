/**
 * Partner Storefront Builder Engine API client (Phases 6–12).
 * Calls `/api/dropshipper/store/builder/*` via the partner BFF.
 */

import { MartApiError } from "@/lib/mart-api/products";
import type {
  PublicStorePage,
  StyleTokens,
} from "@/lib/storefront-engine/types";

async function bffBuilderJson<T>(
  subpath: string,
  init?: RequestInit,
): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const maxAttempts = method === "GET" ? 2 : 1;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetch(`/api/dropshipper/store/${subpath}`, {
        ...init,
        cache: "no-store",
        headers: {
          Accept: "application/json",
          ...(init?.body ? { "Content-Type": "application/json" } : {}),
          ...(init?.headers ?? {}),
        },
      });
      if (!res.ok) {
        if (
          attempt < maxAttempts &&
          (res.status === 502 || res.status === 503 || res.status === 504)
        ) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        let msg = `Request failed (${res.status})`;
        try {
          const data = (await res.json()) as { detail?: unknown; message?: unknown };
          if (typeof data.detail === "string" && data.detail) msg = data.detail;
          else if (typeof data.message === "string" && data.message) msg = data.message;
        } catch {
          /* ignore */
        }
        throw new MartApiError(msg);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && !(err instanceof MartApiError)) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
      throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new MartApiError("Network request failed");
}

export type BuilderTemplateItem = {
  key: string;
  name_bn: string;
  name_en: string;
  description_bn: string;
  description_en: string;
  tier: "free" | "business";
  locked: boolean;
  preview_image_url: string;
  tags: string[];
};

export type BuilderVersionSummary = {
  id: string;
  status: "draft" | "published" | "archived";
  version_number: number;
  template_key: string;
  note: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type BuilderVersionDetail = BuilderVersionSummary & {
  style_tokens: StyleTokens;
  header_config: Record<string, unknown>;
  footer_config: Record<string, unknown>;
  menus_config: Record<string, unknown>;
  pages: Array<PublicStorePage & { id: string; enabled: boolean }>;
};

export type TemplateDemoPreview = {
  template_key: string;
  style_tokens: StyleTokens;
  home_sections: PublicStorePage["sections"];
  demo_products: Array<{
    slug: string;
    title: string;
    selling_price: number;
    compare_at_price: number | null;
    is_verified: boolean;
    verified_label: string;
    warranty_summary: string;
    in_stock: boolean;
  }>;
};

export type BuilderLinkTarget = {
  kind: string;
  value: string;
  label_bn: string;
  label_en: string;
  group: string;
};

export type StorefrontContactInquiryItem = {
  id: string;
  sender_name: string;
  sender_phone: string;
  sender_email: string;
  message: string;
  is_read: boolean;
  created_at: string;
};

export function listBuilderTemplates(): Promise<BuilderTemplateItem[]> {
  return bffBuilderJson<BuilderTemplateItem[]>("builder/templates");
}

export function getTemplateDemoPreview(
  templateKey: string,
): Promise<TemplateDemoPreview> {
  return bffBuilderJson<TemplateDemoPreview>(
    `builder/templates/${encodeURIComponent(templateKey)}/demo`,
  );
}

export function getBuilderDraft(): Promise<BuilderVersionDetail> {
  return bffBuilderJson<BuilderVersionDetail>("builder/draft");
}

export function saveBuilderDraft(
  payload: Record<string, unknown>,
): Promise<BuilderVersionDetail> {
  return bffBuilderJson<BuilderVersionDetail>("builder/draft", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function discardBuilderDraft(): Promise<{ discarded: boolean }> {
  return bffBuilderJson<{ discarded: boolean }>("builder/draft", {
    method: "DELETE",
  });
}

export function publishBuilderDraft(note = ""): Promise<BuilderVersionDetail> {
  return bffBuilderJson<BuilderVersionDetail>("builder/publish", {
    method: "POST",
    body: JSON.stringify({ note }),
  });
}

export function applyBuilderTemplate(
  templateKey: string,
): Promise<BuilderVersionDetail> {
  return bffBuilderJson<BuilderVersionDetail>("builder/apply-template", {
    method: "POST",
    body: JSON.stringify({ template_key: templateKey }),
  });
}

export function resetBuilderDefaults(
  templateKey?: string,
): Promise<BuilderVersionDetail> {
  return bffBuilderJson<BuilderVersionDetail>("builder/reset-defaults", {
    method: "POST",
    body: JSON.stringify({ confirm: true, template_key: templateKey ?? null }),
  });
}

export function listBuilderVersions(): Promise<BuilderVersionSummary[]> {
  return bffBuilderJson<BuilderVersionSummary[]>("builder/versions");
}

export function restoreBuilderVersion(
  versionId: string,
): Promise<BuilderVersionDetail> {
  return bffBuilderJson<BuilderVersionDetail>(
    `builder/versions/${encodeURIComponent(versionId)}/restore`,
    { method: "POST" },
  );
}

export function createDraftPreviewToken(): Promise<{
  token: string;
  preview_path: string;
  expires_at: string;
}> {
  return bffBuilderJson("builder/preview-token", { method: "POST" });
}

export function createBuilderCustomPage(payload: {
  slug: string;
  title: string;
  seo_title?: string;
  seo_description?: string;
  enabled?: boolean;
}): Promise<BuilderVersionDetail> {
  return bffBuilderJson<BuilderVersionDetail>("builder/pages", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteBuilderCustomPage(
  pageKey: string,
): Promise<BuilderVersionDetail> {
  return bffBuilderJson<BuilderVersionDetail>(
    `builder/pages/${encodeURIComponent(pageKey)}`,
    { method: "DELETE" },
  );
}

export function listBuilderLinkTargets(): Promise<BuilderLinkTarget[]> {
  return bffBuilderJson<BuilderLinkTarget[]>("builder/link-targets");
}

export function listPartnerStoreInquiries(): Promise<
  StorefrontContactInquiryItem[]
> {
  return bffBuilderJson<StorefrontContactInquiryItem[]>("inquiries");
}

export function markPartnerStoreInquiryRead(
  inquiryId: string,
): Promise<StorefrontContactInquiryItem> {
  return bffBuilderJson<StorefrontContactInquiryItem>(
    `inquiries/${encodeURIComponent(inquiryId)}/read`,
    { method: "PATCH" },
  );
}

export type PartnerGraceStatus = {
  in_grace: boolean;
  grace_ends_at: string | null;
  days_remaining: number;
  current_template_key: string;
  downgraded_from_template_key: string | null;
  can_use_premium: boolean;
};

export function getPartnerGraceStatus(): Promise<PartnerGraceStatus> {
  return bffBuilderJson<PartnerGraceStatus>("builder/grace-status");
}
