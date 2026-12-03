# VERITAS AI Design System — Mineral Lithograph & Metrology Studio

VERITAS AI combines the editorial clarity of warm limestone architectural ledgers with disciplined dark-mode instrumentation (**Limestone Studio** in Light Mode as default, **Deep Inkwell** in Dark Mode).

---

## 1. Visual Philosophy & Restraint Principles

- **Hairline Ledgers over Card Clutter:** Use crisp `1px` hairline structural boundaries (`border-line`), `divide-y` / `divide-x` grids, and subtle surface stepping (`canvas` -> `surface` -> `subtle`) instead of nested rounded SaaS boxes or drop shadows.
- **No Neon or Decorative Chrome:** Zero glowing borders, zero multi-hue purple/indigo gradients, zero synthetic noise or museum-style plate labels (`PLATE`, decorative crosshairs).
- **Non-Color-Only Semantic Clarity:** Status badges and evaluation outcomes always pair mineral pigment contrast with explicit iconography (`CheckCircle2`, `XCircle`, `AlertTriangle`, `ShieldCheck`) and uppercase/monospace status copy.

---

## 2. Calibrated Color Tokens

### Light Default — Limestone Studio (`:root`)

| Role | CSS Token | HEX / Value | Usage |
| :--- | :--- | :--- | :--- |
| Primary Canvas | `--bg-canvas` | `#F4F2EC` | App & marketing backdrop |
| Elevated Ledger Surface | `--bg-surface` | `#FBFAF7` | Primary content panels, sticky header, modals |
| Subtle Recessed Surface | `--bg-subtle` | `#EAE6DC` | Left specimen column, active row highlight, table headers |
| Code & Payload Surface | `--bg-code` | `#EFECE3` | Monospace diffs, JSON payloads, SDK snippets |
| Hairline Border | `--border-subtle` | `#DCD7CB` | Internal panel dividers, row hairlines |
| Interactive Control Border | `--border-control` | `#867F72` | Inputs, selects, toggle borders (>= 3.41:1 SC 1.4.11) |
| Strong Boundary | `--border-strong` | `#B2AB9C` | Focus/active boundaries, modal borders, scrollbars |
| Primary Ink | `--text-primary` | `#121820` | Headings, metric values, body emphasis |
| Secondary Ink | `--text-secondary` | `#3F4854` | Body copy, subtitles, descriptions |
| Muted Ink | `--text-muted` | `#555D68` | Eyebrows, table headers, timestamps (>= 5.01:1) |
| Primary Button | `--btn-primary-bg` / `fg` | `#152536` / `#FBFAF7` | Primary CTAs (hover `#1F354D`) |
| Accent (Prussian Steel) | `--accent-rgb` | `#194A73` (`25 74 115`) | Active borders, chart trend lines, primary links |
| Supporting (Verdigris) | `--mineral-rgb` | `#195A66` (`25 90 102`) | Token usage series, secondary instrumentation |
| Success (Botanical Viridian) | `--viridian-rgb` | `#165E44` (`22 94 68`) | Passing checks, healthy telemetry, diff additions |
| Warning / PII Redaction | `--ochre-rgb` | `#7E4808` (`126 72 8`) | PII-masked status, drift warnings, major severity |
| Error / Block (Carmine) | `--carmine-rgb` | `#9F1D32` (`159 29 50`) | Failed assertions, blocked gates, diff deletions |

### Dark Mode — Deep Inkwell (`.dark`)

| Role | CSS Token | HEX / Value | Usage |
| :--- | :--- | :--- | :--- |
| Primary Canvas | `--bg-canvas` | `#0E1319` | Dark workspace background |
| Elevated Ledger Surface | `--bg-surface` | `#141A22` | Panels, header, dialogs |
| Subtle Recessed Surface | `--bg-subtle` | `#1B232E` | Sidebar/specimen split, active list states |
| Code & Payload Surface | `--bg-code` | `#0A0E13` | JSON/diff blocks |
| Hairline / Control / Strong | `--border-*` | `#26313E` / `#5E6F85` / `#3D4E63` | Structural rules & WCAG 1.4.11 input borders |
| Primary / Secondary / Muted | `--text-*` | `#F1EFEA` / `#B4BCC6` / `#8792A0` | High-legibility dark ink hierarchy |
| Accent (Lifted Prussian) | `--accent-rgb` | `#6EB0E6` (`110 176 230`) | Dark foreground button text `--btn-accent-fg: #0E1319` |
| Supporting (Lifted Verdigris) | `--mineral-rgb` | `#5AC2CF` (`90 194 207`) | Secondary telemetry plots & labels |
| Success / Ochre / Carmine | `--viridian` / `ochre` / `carmine` | `#54C79B` / `#E5AD4C` / `#F07587` | All >= 5.35:1 contrast on `#141A22` / `#1B232E` |

---

## 3. Typography System

- **Display Headings (`font-serif`):** `Instrument Serif` (`weight: 400`, upright — zero italic punchlines) reserved strictly for strategic top-level moments: marketing hero `<h1>`, auth specimen headlines, onboarding completion title, and app topbar `<h1>`.
- **UI & Dense Data (`font-sans`):** `Geist Sans` for navigation, labels, controls, tables, and form inputs.
- **Technical Identifiers (`font-mono`):** `Geist Mono` with `tabular-nums` for latencies, token totals, p-values, diffs, trace IDs, and API key prefixes.

---

## 4. Accessibility & Interaction Contracts

- **Contrast Thresholds:** Body and muted inks maintain >= 5.01:1 on Limestone Studio (`--bg-surface` / `--bg-subtle`) and >= 5.35:1 on Deep Inkwell; control boundaries (`--border-control`) maintain >= 3.41:1 (WCAG SC 1.4.11).
- **Keyboard & Focus:** Global `2px solid rgb(var(--accent-rgb))` outline (`outline-offset: 2px`) on `:focus-visible`. `CommandPalette` (`⌘K`) implements `combobox` / `listbox` ARIA; `Modal` handles `Escape`, focus trap, focus restoration, and scroll lock; `TelemetryChart` supports `ArrowLeft` / `ArrowRight` / `Home` / `End` / `Escape` and includes a visually clipped screen-reader `<table>` (`overflow-hidden w-px h-px`) to prevent horizontal overflow at `390px`.
- **Reduced Motion:** All modal, toast, panel, and chart-path animations obey `@media (prefers-reduced-motion: reduce)`.
