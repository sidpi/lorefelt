# Lorefelt — Design System

Dark editorial, one accent. Derived from the Figma file `KNbNrJKCW2yOlGnNosIOih`
(`Editorial Redesign — Unslopped` / `Lorefelt — Key Screens (Mint)`).
Implement tokens in `src/app/globals.css` via Tailwind v4 `@theme`; never hardcode hex
values inside components.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--canvas` | `#151412` | page background, always |
| `--surface` | `#1C1A17` | one elevated plane (composer, sticky filter bar) |
| `--surface-raised` | `#221F1B` | hover/active state of a surface |
| `--hairline` | `rgba(232, 228, 221, 0.14)` | 1px rules between stream items |
| `--text` | `#E8E4DD` | headlines, quote text |
| `--text-body` | `#CFCAC2` | reflections |
| `--text-muted` | `#A39E96` | metadata, captions |
| `--accent` | `#3CFFD0` | the single accent: primary CTA, focus ring, active filter |
| `--accent-ink` | `#0E1513` | text on accent |
| `--danger` | `#FF8F7A` | destructive + error text |

Tailwind names: `bg-canvas`, `bg-surface`, `border-hairline`, `text-ink`,
`text-ink-body`, `text-ink-muted`, `text-accent`, `bg-accent`, `text-accent-ink`.

## Typography

| Role | Family | Class |
|---|---|---|
| Quotes, display titles, wordmark | Newsreader (serif) | `font-serif` |
| Reflections, UI, metadata | Inter (sans) | `font-sans` (default on `body`) |
| Counters, scores, tabular metadata | JetBrains Mono | `font-mono tabular` |

Rules:
- Quote text: `font-serif text-2xl`–`text-3xl`, `leading-snug`, `.quote-measure` (`62ch`).
- Curly quotes only (`“ ”`), never straight quotes in rendered copy.
- No tracked-caps eyebrows, no uppercase labels except `<th>` in a data table.

## Layout rules (non-negotiable)

1. **Flat cards.** A quote is a row in a stream separated by `1px` hairline rules — not a
   bordered box inside another bordered box. At most one nesting level.
2. **One accent.** `#3CFFD0` is used for the primary CTA, the active filter chip, the focus
   ring, and vote-active state. Nowhere else.
3. **No pill soup.** Tags are plain text separated by `·`, not rounded chips, unless they are
   clickable filters (then hairline outline, no fill).
4. **Covers are `3:4`.** Always render IGDB covers in a fixed `3:4` container with explicit
   `width`/`height` and `object-cover`. No text overlays inside small thumbnails.
5. **Spoilers mask the whole identity.** When `isSpoiler`, hide character name, scene context,
   and quote text together — show only `<Game> (<Year>) · Late-game spoiler` plus a reveal control.
6. **Measure.** Reflections and quotes cap at `62ch`; never full-bleed paragraphs.
7. **Header hierarchy.** `Sign in with Discord` is a calm monochrome hairline button; only
   `Post a line` is the accent CTA.

## Accessibility floor

- Real `<button>` / `<a href>` for every interactive element; no clickable `<div>`.
- `:focus-visible` ring is `2px` `--accent` with `2px` offset (already global in `globals.css`).
- Images: explicit `width`/`height`, meaningful `alt`; decorative art gets `alt=""`.
- Rate-limit and form errors render into an `aria-live="polite"` region.
- `/submit` warns on unload (`beforeunload`) when a draft is unsaved.
- `color-scheme: dark` is set on `<html>`.
