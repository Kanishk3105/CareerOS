# CareerOS Web — Design Direction

Implements ARCH-002 (Frontend Architecture). This file records the design
decisions behind the web client so later work stays consistent.

## 1. Reference study

Offform (offform.net) was inspected live in a real browser (desktop
1440×900, mobile 390×844, reduced-motion, hover and pointer probes, 29
scroll positions) as a **quality and experience reference**. No code,
layout, asset, copy, or identity was taken from it. What we took are
principles.

### Principles adopted

| Offform principle | Observed as | CareerOS translation |
|---|---|---|
| Restraint lets content carry colour | Near-black canvas; photography is the only colour | The user's own career data (and the 3D orbit built from it) is the colour; chrome stays neutral |
| One accent, one meaning | Magenta only marks "you are here" (active nav, hovered row) | *Signal* chartreuse only marks attention/current state: active route, overdue, next action |
| Typography as interface | Tiny mono labels anchored to a strict column grid | Mono readouts on a 12-column grid — but at legible sizes and carrying **real data**, never decoration |
| A recurring glyph ties the system together | The square ■ as logo, loader, cursor, bullet | The **node-on-orbit** glyph (a ring with a point) as mark, bullet, loader, and focus indicator |
| Hairlines as structure | `LABEL ———— LABEL ■` section rules that draw in on scroll | Same idea with our own rule: label, rule, live count |
| Continuity between moments | Loader line becomes the hero index | The hero trajectory arc becomes the chapter index as you scroll |
| Scroll is narrative | Pinned scenes whose content transforms in place | Pinned 3D stage behind the landing chapters; the camera travels, the orbit reconfigures per chapter |
| Indexed lists with hover reveal | Numbered rows; hover shows a preview | Numbered application rows; hover/focus shows the application's real status history |
| Mobile simplifies, doesn't shrink | Canvases disabled, triptych → single image | Lower-cost scene (fewer particles, capped DPR) or a static SVG orbit; layouts stack |

### Weaknesses we deliberately do not repeat

- **Blocking preloader (9 s+ on software GL).** CareerOS never blocks
  content on 3D. Text and data render first; the scene fades in when ready.
- **`cursor: none` everywhere.** CareerOS has a custom cursor (dot + inertial
  orbit ring that swells over controls and carries verbs like "Open" /
  "Match"), but only for a fine, hovering pointer; it is disabled under
  reduced motion and forced-colours (high-contrast) modes, and the native
  I-beam returns over text fields.
- **10 px all-caps monospace body copy.** Body copy is sentence-case sans at
  ≥ 16 px. Mono is reserved for short labels and numbers.
- **Decorative pseudo-data** ("CTS 0.08"). Every number on screen is real
  (live API status, counts, rates, dates).
- **No `<main>` landmark / unclear reduced-motion support.** Every page
  has landmarks, a skip link, and honours `prefers-reduced-motion`.

## 2. Identity

- **Name in UI:** CareerOS. Mark: node-on-orbit glyph.
- **Mood:** an instrument panel for a long career — precise, calm, editorial.
- **Palette (dark by design; all text pairs ≥ WCAG AA):**
  - `--ink` `#0a0b0f` background, `--panel` `#11131a` surfaces
  - `--paper` `#eeeae2` primary text (warm, not pure white)
  - `--mute` `#8d909b` secondary text
  - `--rule` paper at 14 % — hairlines
  - `--signal` `#c8ff2e` attention / current (chartreuse)
  - `--orbit` `#8aa8ff` neutral data
  - `--flare` `#ff6a4d` overdue / destructive
- **Type:**
  - *Instrument Serif* — display moments (headlines, application titles)
  - *Geist* — UI and body
  - *Geist Mono* — labels, readouts, tabular numbers
- **Grid:** 12 columns, 24 px gutters, 32 px outer margin (16 px on mobile).

## 3. Motion & interaction

- Easing `cubic-bezier(.2,.7,0,1)`; durations 180 ms (UI), 600–900 ms (reveals),
  scroll-linked (scenes).
- **Inertial scroll** (Lenis) drives the real document scroll, so keyboard,
  find-in-page and assistive tech keep working; dialogs pause it and opt out.
- **Route transitions** (View Transitions API): the new page opens as a
  circle from the point you clicked.
- **Split headlines** rise word by word; screen readers get the plain sentence.
- **Magnetic** primary buttons (pointer only).
- `prefers-reduced-motion: reduce` → no inertial scroll, no custom cursor,
  no scroll-linked camera or parallax, instant reveals, static SVG scenes,
  and the horizontal record track becomes a vertical stack.

## 4. Where 3D earns its place

3D is used only where spatial position carries meaning:

1. **Landing journey** — 13 chapters (Career → Education → Experience →
   Skills → Projects → Memory → Job universe → Matching → AI agent →
   Applications → Interviews → Analytics → Future). Education…Projects run
   as a pinned horizontal track while the camera pans; the camera then zooms
   out into the job universe, back in for matching, and dives to the inner
   rings for interviews. Every chapter carries an honest status tag
   (Live / Partial / In development / Next).
2. **Dashboard pipeline orbit** — each real application is a body; its
   ring is its pipeline stage (outer = planned, inner = offer), so the
   shape of the job search is visible at a glance. Overdue deadlines flare.
   Hover labels, click opens the application.

3. **Job universe** — every real posting is a star; colour = your latest
   match result for it.
4. **Agent core** — the one authored model: `public/models/agent-core.glb`,
   generated by `scripts/build-models.mjs` (`npm run models`) so the binary
   has reproducible source. Used on the landing (AI agent chapter) and the
   Agent page, where it idles desaturated while the agent is offline.

Data views stay procedural: a baked model can't express the user's data. Every 3D view has an equivalent accessible list,
and falls back to a static SVG when WebGL is unavailable, on low-power
devices, or with reduced motion. The 3D code is lazy-loaded so it never
delays authentication or navigation (ARCH-002 §39).

## 5. Architecture notes

- Vite + React + TypeScript; React Router with centralized routes;
  TanStack Query for server state (ARCH-002 §13–14).
- One API client (`src/services/api`) owns auth headers, token refresh on
  401, error normalization, and timeouts (§11–12).
- No credential is ever readable by page scripts or kept in browser
  storage (§32). The access token lives in memory; the refresh token lives
  only in an HttpOnly, SameSite=Strict cookie scoped to `/api/v1/auth`,
  honoured only with the `X-CareerOS-Client: web` header (CSRF guard,
  ARCH-007 §56/§94). On load the app silently restores the session through
  that cookie, so reloads and new tabs stay signed in.
- Feature folders own their API calls, hooks, and components (§5–6).

## 6. Product intelligence (profile → understanding → action)

The interface is organised around what the user is doing — **Control**,
**Me** (Profile, Memory), **Discover** (Recommended, Jobs), **Act**
(Applications, Agents), **Understand** (Analytics) — and every surface
follows the same honesty rules:

- **The profile is the source of truth.** Resumes feed it only through a
  review step: every extracted value shows the resume line it came from,
  nothing is saved until the user keeps it, and lists only gain entries.
- **No invented numbers.** Match scores are the deterministic matcher's;
  readiness is a count of named checks (shown as lit segments, never a
  percentage); recommendation reasons and gaps are derived from the same
  comparison as the score.
- **Easy Apply applies to the posting in the URL** (routes are keyed by id,
  the request names the job, and the backend refuses mismatched matches).
  Success is shown only after the application, status change and
  submission snapshot are committed. Sensitive answers (legal,
  compensation, demographic) are confirmed on every application and are
  not remembered unless the user asks.
- **Answer memory is scoped:** a saved answer is reused only for the same
  question key (work authorisation for the EU is never used for the UK);
  employer-specific questions are never reused.
- **Agents act alone only when read-only.** Changes to the pipeline are
  proposals with *why*, *what approving does* and *what's still needed*;
  submission always stays with the user in Easy Apply.

Motion additions follow §3: readiness segments light in sequence, the
Easy Apply stepper glows on the current step, cards carry a pointer
spotlight (fine pointers only), and the skills row drifts slowly —
pausing on hover, focus, drag or the Pause control, and standing still
under reduced motion. 3D adapts by device tier (high / standard / low →
full / lighter / static), not only by screen size.
