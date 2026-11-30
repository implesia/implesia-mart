"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { getBlogHero, saveBlogHero, type BlogHero } from "@/lib/mart-api/blog-hero";
import { listAdminBlogPosts } from "@/lib/mart-api/blog-posts";

import { ActiveStatusField } from "../../../_components/admin-ui";
import { FormCloseGuard } from "../../../_components/form-close-guard";
import {
  BlogCard,
  BlogHeader,
  BlogModal,
  FormError,
  Labeled,
  setBlogQuery,
  useBlogNav,
  useReturnFocus,
} from "./blog-shared";
import { useI18n } from "@/lib/i18n/provider";

type Draft = {
  isActive: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  countLabel: string;
};

function draftFrom(hero: BlogHero): Draft {
  return {
    isActive: hero.isActive !== false,
    eyebrow: hero.eyebrow,
    title: hero.title,
    subtitle: hero.subtitle,
    countLabel: hero.countLabel,
  };
}

export function BlogHeroEditor() {
  const { tx } = useI18n();
  const [count, setCount] = useState(0);
  const [hero, setHero] = useState<BlogHero | null>(null);
  const [loadError, setLoadError] = useState("");
  const params = useSearchParams();
  const { pathname, router } = useBlogNav();
  const editing = params.get("edit") === "hero";
  const [notice, setNotice] = useState("");
  const { focusEdit, markReturn } = useReturnFocus(editing);
  const empty =
    !hero ||
    (!hero.eyebrow.trim() && !hero.title.trim() && !hero.subtitle.trim());

  useEffect(() => {
    let active = true;
    listAdminBlogPosts()
      .then((posts) => {
        if (active) setCount(posts.filter((post) => post.isActive !== false).length);
      })
      .catch(() => {
        if (active) setCount(0);
      });
    getBlogHero()
      .then((next) => {
        if (active) setHero(next);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load the hero.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function setEditing(open: boolean) {
    if (!open) markReturn();
    setBlogQuery(router, pathname, "edit", open ? "hero" : null);
  }

  async function save(draft: Draft) {
    const saved = await saveBlogHero({
      isActive: draft.isActive,
      eyebrow: draft.eyebrow.trim(),
      title: draft.title.trim(),
      subtitle: draft.subtitle.trim(),
      countLabel: draft.countLabel.trim(),
    });
    setHero(saved);
    setNotice("Saved.");
    window.setTimeout(() => setNotice(""), 1600);
    setEditing(false);
  }

  if (!hero) {
    return (
      <div className="min-w-0 space-y-4">
        <BlogHeader
          sectionId="hero"
          title={tx("Hero")}
          description={tx("Opening copy and article count.")}
          editLabel="Edit hero"
          onEdit={() => setEditing(true)}
          editRef={focusEdit}
        />
        <p className="text-sm text-neutral-600">
          {loadError || tx("Loading the hero…")}
        </p>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <BlogHeader
        sectionId="hero"
        title={tx("Hero")}
        description={tx("Opening copy and article count.")}
        editLabel="Edit hero"
        onEdit={() => setEditing(true)}
        editRef={focusEdit}
      />
      {notice ? (
        <p role="status" className="text-sm font-medium text-emerald-800">
          {notice} {tx("This section is up to date.")}
        </p>
      ) : null}
      <BlogCard
        headingId="blog-hero-card"
        title={tx("Hero")}
        description={
          hero.isActive === false
            ? "Hidden on the blog list."
            : "Shown at the top of the blog list."
        }
        active={hero.isActive !== false}
        empty={empty}
        emptyTitle="No hero content yet"
        emptyBody="Add the heading for the top of the blog list."
      >
        <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)] px-4 py-8 text-center sm:px-8">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(43,192,181,0.24),transparent_60%)]"
          />
          <div className="relative z-10">
            <p className="inline-flex items-center rounded-full bg-primary/15 px-3 py-1 text-xs font-medium tracking-wide text-[#7de0cf] uppercase ring-1 ring-primary/25">
              {hero.eyebrow.trim() || tx("Eyebrow")}
            </p>
            <p className="mt-2.5 text-xl font-semibold text-white">
              {hero.title.trim() || tx("Title")}
            </p>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-white/75">
              {hero.subtitle.trim() || tx("Subtitle")}
            </p>
            <p className="mt-4 inline-flex items-baseline gap-2 rounded-xl bg-white/[0.06] px-4 py-2 text-sm text-white/80 ring-1 ring-white/10">
              <span className="text-2xl font-bold text-white tabular-nums">{count}</span>
              <span>{hero.countLabel.trim() || tx("Articles")}</span>
            </p>
          </div>
        </div>
      </BlogCard>
      {editing ? (
        <HeroForm hero={hero} onClose={() => setEditing(false)} onSave={save} />
      ) : null}
    </div>
  );
}

function HeroForm({
  hero,
  onClose,
  onSave,
}: {
  hero: BlogHero;
  onClose: () => void;
  onSave: (draft: Draft) => void | Promise<void>;
}) {
  const { tx } = useI18n();
  const initial = draftFrom(hero);
  const [draft, setDraft] = useState(initial);
  const [baseline] = useState(initial);
  const [titleError, setTitleError] = useState("");
  const [saving, setSaving] = useState(false);
  const formId = useId();

  async function save() {
    if (saving) return;
    if (!draft.title.trim()) {
      setTitleError("Title is required.");
      return;
    }
    setSaving(true);
    try {
      await onSave(draft);
    } catch (caught) {
      setSaving(false);
      setTitleError(
        caught instanceof Error ? caught.message : "Could not save the hero.",
      );
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={draft} onClose={onClose}>
      <BlogModal
        titleId="blog-hero-modal-title"
        title={tx("Edit hero")}
        description={tx("Update the banner at the top of the blog list.")}
        saving={saving}
        onClose={onClose}
        onSave={save}
      >
        <ActiveStatusField
          checked={draft.isActive}
          onChange={(isActive) => setDraft({ ...draft, isActive })}
        />
        <Labeled
          id={`${formId}-eyebrow`}
          label={tx("Eyebrow")}
          value={draft.eyebrow}
          placeholder={tx("Short line above the title")}
          onChange={(eyebrow) => setDraft({ ...draft, eyebrow })}
        />
        <div>
          <Labeled
            id={`${formId}-title`}
            label={tx("Title")}
            required
            value={draft.title}
            placeholder={tx("The main line on the blog list")}
            invalid={Boolean(titleError)}
            onChange={(title) => {
              setDraft({ ...draft, title });
              setTitleError("");
            }}
          />
          <FormError message={titleError} />
        </div>
        <Labeled
          id={`${formId}-subtitle`}
          label={tx("Subtitle")}
          value={draft.subtitle}
          placeholder={tx("A short line under the title")}
          multiline
          onChange={(subtitle) => setDraft({ ...draft, subtitle })}
        />
        <Labeled
          id={`${formId}-count`}
          label={tx("Count label")}
          value={draft.countLabel}
          placeholder={tx("আর্টিকেল")}
          onChange={(countLabel) => setDraft({ ...draft, countLabel })}
        />
        <p className="text-sm text-neutral-500">
          {tx("The number is the count of active articles. Leave the label empty to show only the number.")}
        </p>
      </BlogModal>
    </FormCloseGuard>
  );
}
