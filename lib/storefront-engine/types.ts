/**
 * Shared TypeScript types for the Phase 6 template-driven storefront engine.
 * Mirrors `app/services/storefront_section_registry.py` and `app/services/storefront_engine_service.py`.
 */

export type StoreTemplateTier = "free" | "business";
export type StoreVersionStatus = "draft" | "published" | "archived";
export type StorePageType = "home" | "products" | "about" | "contact" | "policy" | "custom";

export type SectionLinkKind =
  | "page_ref"
  | "product"
  | "category"
  | "https"
  | "tel"
  | "mailto"
  | "whatsapp";

export type SectionLink = {
  kind: SectionLinkKind;
  value: string;
  label?: string;
};

export type StyleTokens = {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  button_color: string;
  button_text_color: string;
  header_bg: string;
  background_color: string;
  font_heading: "plus_jakarta" | "hind_siliguri" | "inter" | "playfair";
  font_body: "hind_siliguri" | "inter" | "plus_jakarta";
  radius: "none" | "sm" | "md" | "lg" | "full";
  density: "compact" | "comfortable" | "spacious";
  button_style: "solid" | "outline" | "pill";
  card_style: "bordered" | "elevated" | "flat";
  header_style: "classic" | "centered" | "minimal";
};

export type GeneralSectionType =
  | "announcement_bar"
  | "header"
  | "hero"
  | "trust_strip"
  | "category_strip"
  | "product_grid"
  | "promo_banner"
  | "image_with_text"
  | "real_reviews"
  | "faq"
  | "rich_text"
  | "contact_info"
  | "newsletter_whatsapp"
  | "footer";

export type PdpSectionType =
  | "pdp_gallery"
  | "pdp_buy_box"
  | "pdp_trust_tiles"
  | "pdp_highlights"
  | "pdp_specs"
  | "pdp_tabs"
  | "pdp_reviews"
  | "pdp_related"
  | "pdp_sticky_bar";

export type SectionType = GeneralSectionType | PdpSectionType;

export type SectionFieldKind =
  | "text"
  | "textarea"
  | "rich_text"
  | "image"
  | "link"
  | "boolean"
  | "number"
  | "select";

export type SectionFieldSpec = {
  name: string;
  kind: SectionFieldKind;
  max_length?: number;
  options?: readonly string[];
  default?: unknown;
};

export type SectionRegistrySpec = {
  type: SectionType;
  label_bn: string;
  label_en: string;
  variants: readonly string[];
  allowed_pages: readonly StorePageType[];
  max_blocks: number;
  fields: readonly SectionFieldSpec[];
};

export type SectionBlock = {
  id: string;
  [key: string]: unknown;
};

export type SectionInstance = {
  id: string;
  type: SectionType;
  variant: string;
  enabled: boolean;
  settings: Record<string, unknown>;
  blocks: SectionBlock[];
};

export type StorePageSchema = {
  id?: string;
  page_key: string;
  page_type: StorePageType;
  path: string;
  title: string;
  enabled: boolean;
  sort_order: number;
  seo_config: Record<string, unknown>;
  sections: SectionInstance[];
};

export type StoreVersionSummary = {
  id: string;
  status: StoreVersionStatus;
  version_number: number;
  template_key: string;
  note: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type StoreVersionDetail = StoreVersionSummary & {
  style_tokens: StyleTokens;
  header_config: Record<string, unknown>;
  footer_config: Record<string, unknown>;
  menus_config: Record<string, unknown>;
  pages: StorePageSchema[];
};

export type StoreTemplateItem = {
  key: string;
  name_bn: string;
  name_en: string;
  description_bn: string;
  description_en: string;
  preview_image_url: string | null;
  tier: StoreTemplateTier;
  is_multi_page: boolean;
  is_active: boolean;
  sort_order: number;
  locked: boolean;
};

export type PublicStorePage = {
  page_key: string;
  page_type: StorePageType;
  path: string;
  title: string;
  sort_order: number;
  seo_config: Record<string, unknown>;
  sections: SectionInstance[];
};

export type PublicStoreVersion = {
  version_number: number;
  template_key: string;
  style_tokens: Partial<StyleTokens>;
  header_config: Record<string, unknown>;
  footer_config: Record<string, unknown>;
  menus_config: Record<string, unknown>;
  pages: PublicStorePage[];
};
