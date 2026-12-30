# CLAUDE.md

*Last updated: 2026-08-31 — **This file was condensed** (~19.5k → ~8k words). Nothing was
decided or undecided by the trim: every ⚠️ trap, binding decision, constant and identifier is
still here, in fewer words. What was cut is narrative — the "why we chose this over that" for
past passes, which lives in the `alfred-history` skill. **Style rule going forward: state the
rule and the consequence, not the story.** A trap gets one sentence saying what breaks; a
decision gets one line. If an entry needs three paragraphs of reasoning, the reasoning belongs
in the history skill and the rule belongs here.*

*Shipped 2026-09-22: **Logs filters to one month** (§3.6). The ledger draws the month
`viewMonth`/`viewYear` name and nothing else; the picker, the pill's swipe and the `Earlier
months` tail all set that month and the ledger is rebuilt. This **reverses** the append-only
scope of 2026-08-09 on owner report — months already visited stayed on the page, so going back to
one showed it stacked under everything since. Gone with it: `logsMonthsShown`, `_logsTotalMonths`,
`loadOlderMonths()`, `logsScrollToMonth()`/`logsScrollToYm()`, and **the whole scroll-position
readout** (`SPY_LINE`, `LOGS_PARK`, `spyResolve()`, `wireLogsSpy()`, `suppressSpy()`/`releaseSpy()`,
`_jumpClamped`) — with one month on the page there is no position to read, only a selection, so the
pill is a selector on Logs exactly as on Trends. Two traps: **`renderedKey` for Logs had to move
from `activeMonth` to `viewMonth`**, or a tab switch repaints the month the user left; and **a
one-month ledger is usually too short to scroll**, so the lift-off rarely engages on Logs and the
suite's lifted-pill check moved to Trends (§3.12). Rows for every month are still bucketed — the
tail reads `_logsMonthKeys` to name the next month back **holding data**, so the picker, the swipe
and the tail still agree about what a month is.*

*Shipped 2026-09-22: **a receipt photo is ONE transaction at its total** (§2, §3.8). The base
`EXTRACT_PROMPT`'s multi-transaction rule read a receipt's line items as a list of transactions, so
a photo came back split by item when the total was wanted. **`RECEIPT_PROMPT` is a photo-only
rider** appended in `handleParse`'s image branch alone — the TEXT path's multi-entry behaviour
("lunch RM15, grab RM9") is deliberately untouched. It pins amount to the grand total, description
to the merchant, one category for the whole receipt, and allows several elements only for several
separate receipts or when the caption asks for a split. ⚠️ **This is an Apps Script change and needs
a REDEPLOY** (§4) — until then the live script still splits. So the client also carries the escape
hatch, which works today: **`Combine into one entry`** in the review sheet (`#review-combine-btn`),
offered **only on `web-image`, only for 2+ rows, only when every row is the same type**. It sums the
amounts and hands one entry to the ordinary confirm modal — the only place every field is editable.
⚠️ **Category comes from the LARGEST row**, not the first, or a RM 90 grocery run files under its
RM 2 plastic bag. Four browser checks; three negative controls (category source, the photo-only
gate, and the `[hidden]` override) were each proved to fail.*

*Shipped 2026-09-22: **the capture sheet survives the soft keyboard** (§3.8). With the keyboard up,
the send arrow took two taps — the first only dismissed it. **Two causes, two fixes.** (1) The
viewport meta now carries **`interactive-widget=resizes-content`**, so the keyboard shrinks the
**layout** viewport; Chrome's default `resizes-visual` leaves `position: fixed` at full height
**behind** the keyboard, and the send button measures **252px** above the layout-viewport bottom —
inside a ~300px keyboard. ⚠️ **This is NOT `viewport-fit=cover`** — every `env(safe-area-inset-*)`
stays inert and no derived geometry moves (§3.3); asserted, including that `viewport-fit` is absent.
(2) Every button in `#capture-card` now **preventDefaults `pointerdown`**, so a tap never blurs the
input: the blur dismissed the keyboard, the viewport resized under the finger, and the button had
moved by the time `click` was dispatched. `click` still fires, so the inline `onclick`s are
untouched. Four browser checks; ⚠️ **two of them were vacuous in their first draft** — a dispatched
`pointerdown` moves no focus, and `setViewportSize()` shrinks the layout viewport whatever the meta
says (§3.12).*

*Shipped 2026-09-22: **the capture parse retries a transport miss** (§3.8). A POST to Apps Script
is answered with a 302 to its googleusercontent echo URL, and `fetch` follows it as a GET; when
that handshake goes wrong the GET lands on `/exec` itself and **`doGet()`'s plain-text health line
comes back where the JSON should be**. That string reaching `JSON.parse` is the reported
`Could not read that: Unexpected token 'P', "Project Al"... is not valid JSON` — **not a model
error, and nothing the model was ever asked**. `parseCapture()` now reads the body as text, parses
it itself, and **retries exactly once on a transport miss** (non-JSON body or non-ok status), each
attempt on its own 25s budget. ⚠️ **A backend `{error:…}` and an abort never retry** — the first is
a real answer and repeating it burns another LLM call, the second may still be running. The note a
user sees is copy now, never a `JSON.parse` diagnostic. Four browser checks; the negative control
reproduced the reported string character for character.*

*Previously 2026-09-05: **the piggy bank's coin is gold** (`#E3A21C`, §3.15), in both the app icon
PNGs and the Today masthead. Sienna read as a copper disc; gold is what makes the drawing say
*money* without being told. It is the app's one hue that is not sienna or a tint of it, and it is
representational — **sienna is still the only primary**, and nothing about buttons or charts
changes. ⚠️ **The coin's ink had to stop flipping with the theme.** `--coin-ink` draws the `$` and
the coin's outline ON the gold, so its ground never changes; the page's ink inverts to warm-white
on dark, which on gold is ~1.8:1 and blanks the one element that says money. Fixed dark ink is
~8.4:1 in both themes, so `--coin`/`--coin-ink` have **no dark override** — the deliberate mirror
of "a token that reads on two grounds needs two values" (§8). The regression is invisible in the
light theme, so the suite resolves the token and runs in both projects; the negative control
failed in the dark run only. Same day, earlier: **the loader retune** (nib 10.5, 110px, 36-unit
lift, 800ms) and **seven marker marks for the app's empty states**; both are in §3.15 and §6.*

*Previously 2026-09-05: **seven marker marks for the app's empty states** (§3.15). Every blank
moment that was one line of grey text — failed load, no `?user=` link, no rows yet, no expenses
this month, too few spending days, the end of the ledger, no recurring series — now carries a
drawn mark from the same nib. They live in `INK_MARKS` and are reached through `inkMark(name)`.
Three rules are new and each is asserted: **they never animate** (the loader and the receipt move
because something is in flight; an empty state is the absence of anything happening, and a moving
mark there reads as a spinner that never resolves), **each carries exactly one sienna path** — and
it is always the part holding the meaning, the arrow or the seal or the sand, never a tint — and
**no literal hex appears in any of them**, since they sit on both grounds. Two of the seven were
also open roadmap items and both are now closed: the failed load is a card with a **Try again**
button instead of bare red text, which retires the ⚠️ that was **the last emoji in the app**; and
the first-run state **split in two** — a person who has already opened a valid `?user=` link is no
longer told to go and open their `?user=` link. `init()` gave up its body to `loadAndRender()` so
the retry re-runs the load without re-wiring the pill's gestures a second time. Two traps worth
the ink: **a drawn rectangle needs `box()`, never a four-point `stroke()`** (chaikin rounds the
corners away and the open box read as a cereal bowl), and **the `bag` was a wallet for two drafts**
— a rectangle with a band and a clasp dot is the envelope with its flap flattened, and at 60px
they were the same drawing. Previous banner (the marker loader and the pig app icon, §3.15, §3.11)
is in the history skill.*

*Two facts that live nowhere else: earlier roadmap files were folded into §6 (2026-07-19), and `index.html`
comments still reference roadmap phase names — §6 and the history skill keep those resolvable.*

*Shipped 2026-10-31: **the Today hero lost its chart** (§3.5). Six unlabelled monthly bars said nothing the pace card and Trends do not; a burn-down was rejected as a copy of the pace card. The hero is label, figure, sub-line. `heroBaselinePlugin` went too, so nothing is passed to `Chart.register()`. Front-end only — no redeploy.*

*Shipped 2026-10-31: **the ledger is private** (§2, §3.1). The repo is public, and it held the
Sheet ID (readable by anyone, since the Sheet was link-shared for GViz) and the write key `8891`
— so anyone reading the source could read, edit and delete every row. Now **the Sheet is
RESTRICTED and the page holds no secret.** Every request — reads included — goes to Apps Script
with `{user, token}`; `authUser()` checks the pair against the `USER_TOKENS` Script Property and
**overwrites `data.user` with the authenticated id**, so reads return only the caller's rows and
edit/delete refuse a row they do not own. The token arrives once as `?t=` in each person's link,
lives in `localStorage('alfred_token:<user>')`, and is **stripped from the address bar on load**. GViz,
`SHEET_ID` and `SECRET_KEY` are gone from `index.html`. ⚠️ **Needs a REDEPLOY plus three owner
steps** (§4) — until then the new page cannot read anything.*

*Shipped 2026-12-30: **launch paints the saved ledger first** (§3.16). The app showed the loader
until Apps Script answered, which takes seconds. The last server rows now live in
`localStorage('alfred_ledger:<user>')` and paint at once; the sheet refreshes behind them.
Chart.js and the font CSS no longer block first paint. Front-end only — no redeploy.*

---

## 0. Overview & product model

**Project Alfred** — a personal budget-tracker PWA on GitHub Pages. Captures expenses from
natural language or receipt photos, tracks them against the month's budget, visualises spend.
The shared Google Sheet's own Apps Script is the entire backend. Fully serverless, ~$0/month (§5).

**Two pillars:** capture must be effortless (seconds, confirm-before-save); analytics are
pull-based and visual. A nightly push digest was the third pillar until Phase F (2026-07-19)
retired it on real-usage evidence; its *math* outlived it as the Today glance line until
2026-08-31, when that line was removed too. **Nothing of the digest remains** —
`computeTodayGlance`/`todayGlanceHtml` are deleted.

**Budget reframe is a rename only.** Surfaces say *budget*; the data model is untouched — rows
keep `Type: Income`, and **a month's budget = that month's logged income**. No stored budget
number. **No month carry-over, ever** — each month is a sealed page (an invariant, already true
in code). Multiple *named* budgets are a future direction (§6 "Trips").

**The Telegram bot is decommissioned (2026-07-16).** Its repo (`timothycjin-cyber/project-alfred`)
is a historical record; nothing of that stack runs. Rows it wrote (Source `telegram`/`telegram-image`)
remain valid data. `apps-script/Code.gs` is the **single** extraction/validation implementation.

---

## 1. Shared Data Layer — Google Sheet

- **Sheet:** Project_Alfred · **Tab:** Sheet1 · **ID:** deliberately not written here (the repo is public; open the Sheet from the owner's Drive). Old commits still hold it — safe only while General access stays Restricted.

| Idx | Column | Notes |
|---|---|---|
| 0 | Date | Apps Script's `read` returns `yyyy-MM-dd` in the spreadsheet's own zone (`cellOut()`). Historically GViz returned `Date(YYYY,M,D)` with **month 0-indexed**; `gvizDateToIso()` (extracted from `mapGvizRows`, shared by both tabs) adds +1. ⚠️ Reading the ISO back with `new Date(iso)` parses **UTC** midnight while every getter is **local** — use **`parseRowDate()`**, never `new Date(row.Date)` (§3.12). |
| 1 | Amount (MYR) | Numeric |
| 2 | Category | String |
| 3 | Description | String |
| 4 | Source | `web`/`web-image` (capture), `dashboard` (plain FAB add), `recurring` (§3.13), `telegram`/`telegram-image` (historical) |
| 5 | Type | Expense or Income |
| 6 | UID | Opaque short id. Apps Script uses `Date.now().toString(36)`+random; bot rows are 12-char hex. **Never assume a format.** |
| 7 | User | User id (integer as string; historically the Telegram chat_id). Written on every add/edit. |

**Income Categories:** Salary, Freelance, Bonus, Investment, Side Income, Reimbursement, Other Income
**Expense Categories:** Food & Dining, Transport, Bills & Utilities, Shopping & Groceries, Subscriptions, Entertainment, Other

**`Recurring` tab** — series *definitions* only, never ledger rows (§3.13). Columns: `SeriesID`
· `User` · `Type` · `Amount` · `Category` · `Description` · `Cadence` · `StartDate` · `EndDate`
(reserved, no UI) · `Active` · `Created`. Created automatically by `getRecurringSheet()` on
first save. Read through `read` with `sheet:'recurring'`; a missing tab is `{rows:[]}` — "no
series", never an error.

⚠️ **The Sheet's General access must stay RESTRICTED.** Nothing but the script reads it. Link
sharing would re-open every row to anyone holding the ID, which is in this repo's history.

**`PushSubs` tab** is retired (Phase F); nothing references it. Owner may delete it.

Empty-User rows are legacy owner rows. The strict filter renders only exact matches — keep
backfilling col H.

---

## 2. Backend — Google Apps Script (`apps-script/Code.gs`)

In-repo `apps-script/Code.gs` is the source of truth.

- **Web App URL:** `https://script.google.com/macros/s/AKfycbzxRLfHCAbCspXIWSRt1xVAbLnNPlhiHHaWpTHGB23N1wkoMU74nHifMT9prU3rM4m6/exec`
- **Deployment:** Execute as Me, Access Anyone.
- **Auth (2026-10-31):** every POST carries `{user, token}`; `authUser()` checks it against the `USER_TOKENS` Script Property (JSON `{"<user>":"<token>"}`) and replaces `data.user` with the authenticated id. No action runs without it. **There is no shared key** — `8891` is retired. ⚠️ Edit/delete (ledger and recurring) refuse a row whose owner column is not the caller (`ownsRow()`), answering `row not found` so nothing leaks. **Tokens are minted by running `issueUserLinks()` by hand** in the editor: it gives every `ALLOWED_USERS` id a token if missing and logs one link per user. Revoke by deleting an entry from `USER_TOKENS`. The token compare is constant-time (`sameString()`).
- `read` — `{sheet:'ledger'|'recurring'}` → `{rows:[[…]]}`, the caller's rows only, arrays in column order, dates ISO. **The only way the page sees the Sheet.**
- **All requests POST as `text/plain`** to stay CORS-simple (no preflight).
- ⚠️ **To update: Deploy → Manage deployments → Edit → new version. NEVER create a new deployment** (different URL). Don't redeploy unless code changed.

**Actions (`doPost`):**
- `add`/`edit`/`delete` — row writes; both write User col H. `handleAdd` honors a client `uid`, and **refuses a `uid` it already holds** (`{success:true, uid, duplicate:true}`, no append) — the sheet arbitrates recurring idempotency, since another device may have written the same derived UID after this client's last `read`. Helpers: `findRowByUID()`, `generateUID()`, `backfillUIDs()`.
- `recurring` — series definitions only. Three ops via `data.op` (`add`/`edit`/`delete`). Helpers: `getRecurringSheet()`, `findRecurringRowById()`. Occurrences are written by the *client* via the ordinary `add`, so there is exactly one row-writing path.
- `parse` — `{user, text | image_b64[, mime][, caption]}` → `{transactions:[…], dropped, note?}`. `EXTRACT_PROMPT` (array-return schema) + `validate_transactions()`. **Extract only — never writes.** Guarded by `ALLOWED_USERS` + input size caps.
  ⚠️ **`RECEIPT_PROMPT` is appended in the IMAGE branch only.** A receipt is one purchase; the base prompt's multi-transaction rule reads its line items as a list of transactions. The rider pins **one element at the grand total** (after tax, service charge, rounding, discount), merchant as description, one category for the whole receipt. Several elements are correct only for **several separate receipts**, or when the **caption** asks for a split. **Never fold it into `EXTRACT_PROMPT`** — the text path's multi-entry behaviour (`lunch RM15, grab RM9`) depends on the rule the rider overrides.
- `insights` — LLM phrasing of client-computed facts (`max_completion_tokens` 160).

**Model: `gpt-5.6-luna`** (upgraded from `gpt-4o-mini`, 2026-08-31), on the same
`/v1/chat/completions` endpoint. It is a **reasoning** model, so three request-shape rules bind
`callOpenAI()`:
- ⚠️ **`max_tokens` is rejected — the parameter is `max_completion_tokens`.** A 400, not a
  degraded answer.
- ⚠️ **No `temperature`** (nor `top_p`/penalties): the gpt-5.x schema dropped the sampling knobs,
  and sending one is a 400. Extraction's old 0.1 is carried by the prompt's hard schema plus
  `validateTransactions()`; the insights call's 0.6 is simply gone.
- ⚠️ **`reasoning_effort: 'none'`, pinned.** The default is `medium`, and reasoning tokens are
  billed against the output budget — at any other effort the 160-token insights call spends its
  whole allowance thinking and **returns empty content**, which the client reads as a failure and
  falls back to the deterministic narrative. Raising effort means raising every
  `max_completion_tokens` with it, and paying capture-flow latency against the 25s client timeout.
- Vision (`image_url` parts) is unchanged, so the receipt-photo path needs no edit.

**Script Properties:** `OPENAI_API_KEY`, `ALLOWED_USERS`. (`FIREBASE_SA_JSON` / `FCM_PROJECT_ID`
are dead after Phase F.)

---

## 3. Dashboard (`index.html`) — current state

**Live:** https://timothycjin-cyber.github.io/Alfred/ — constants are in the inline `<script>`. **⚠️ This URL tracks the repo name.** Renaming the GitHub repo changes the GitHub Pages path (`github.io/<repo-name>/`), and Pages does **not** redirect the old path (unlike `github.com/<owner>/<repo>`, which does) — every previously bookmarked/shared `?user=` link and home-screen PWA install 404s the moment the repo is renamed. Repo was renamed `alfred-dashboard` → `Alfred` 2026-08-29; re-share links and reinstall the PWA from the new URL.

### 3.1 User filtering (strict, deliberate)

- `activeUser` from `?user=`, falling back to `localStorage('alfred_user')` (written whenever the param is present) — `start_url` can't carry per-user state.
- `activeToken` from `?t=`, stored **per user** as `localStorage('alfred_token:<user>')` (`tokenKey()`) and **removed from the URL by `history.replaceState`** at once. The old single `alfred_token` key is moved to `_storedUser` once. ⚠️ **Keyed per user so a link can never pair one id with another's token, and never erases one.** ⚠️ `alfred_user` is only overwritten when the link's user has a token (or nobody is stored yet) — a tokenless link for someone else shows `Link out of date` once and leaves the plain-launch user alone. `authBody()` adds both to every POST.
- **The `?user=` filter is not the lock — the token is.** A user without a working token (none, or `unauthorized` → `linkRejected`) sees a third empty state, **`Link out of date`**.
- **Strict filter:** a row renders only if `activeUser` is non-empty AND matches exactly. No `?user=` → zero rows (intentional privacy). Always test with `?user=YOUR_CHAT_ID`.
- **No household / "view all" toggle — never add one.**

### 3.2 Design system & motion

M3 Expressive · Roboto Flex · ink monochrome tokens · burnt-sienna accent (`--sienna: #C2542D`).
FAB/modals/nav pill share a liquid-glass aesthetic. Theme-aware via `prefers-color-scheme`.
**Ledger voice: no emoji, no exclamation marks, quiet verdicts.**

**Visual grammar:** *length* = money (horizontal bar, or a vertical column's **height** where
the x-axis is time, as in the Logs day chart). The Trends calendar grid is the only cell grid,
tinted on the **sienna ramp** = spend-per-day; sienna reads as *heat*, so **semantic red stays
reserved for expense/overspend figures and deltas** — a whole grid never goes red/green. The
donut ring is a **shape** carrying no text; the list beneath labels it, with per-row bars in the
**category palette**, never semantic red. A zero-spend day is `--outline-variant` gray, not a
short red bar — a rail isn't an expense.

**Type.** Roboto Flex is variable, so `font-variation-settings` on `body` **overrides
`font-weight` on every descendant**. `body` sets **`'wdth' 100` only** — ⚠️ **never pin `'wght'`
there**: it silently flattens the whole ramp while stylesheets still say 700/800/900, and
`getComputedStyle().fontWeight` still reports the declared value, so nothing in the DOM reveals
it. Only `.hero-amount` and `.archive-net` set the axis, deliberately and locally. Ramp is
**500–800** (650/750 for half-steps); for anything new, go one step below what a flattened
rendering would tempt you into.

**`--font-display` (Newsreader)** is the only non-Roboto face and sets exactly one thing: the
masthead month (§3.4). **Don't spread it.** ⚠️ Verifying it needs *rendered pixels*, not advance
width — "August" at 31px is 93.6px in Newsreader vs 93.0px in Roboto Flex, so a width probe
passes with the serif never loading.

**Colour:**
- **Light and dark semantic tokens are separate values.** Light `--semantic-income`/`--semantic-expense` = **#007A52 / #C62828**; dark = **#2ECC71 / #FF4D4D**. One pair tuned on dark cleared only 2.9:1 / 4.1:1 on white. **`--loader-ink` is a third such pair** (#12100E / #F2EDE7): warm-black on paper, warm-white on near-black. It is deliberately not `--on-surface` — that token is a cool grey tuned for text, and a marker stroke in cool grey reads as a widget instead of a drawn line.
- ⚠️ **`--coin` / `--coin-ink` are the deliberate EXCEPTION to that rule — one value each, no dark override.** They colour the pig's gold coin and the `$` drawn on it, and the coin's ground is its own fill rather than the surface, so a second value would be wrong rather than missing (§3.15).
- **Good news is stated, not coloured.** `.tile-chip.good`, `.today-good` and the on-track pace strip are **neutral ink**. Only bad states (`.tile-chip.bad`, `.income-bar-status.over`) keep semantic colour and solid fill.
- **Sienna is the only primary** (FAB, `.btn-primary`, `.capture-send`); `--primary` (near-black/near-white ink) is **not** a button fill, so two things never both claim primary. Red is **not a selection state** — `.type-toggle` active segment is `--on-surface`.

**Icons** are inline SVG inheriting `currentColor`, never emoji — an emoji glyph is coloured by
the OS font, so a `CAT_COLORS`-tinted chip carried a clashing glyph. Both call sites
(`categoryBreakdownHtml`, `txnRowHtml`) pass **`color:` as well as the background tint**.
⚠️ `CAT_ICONS` holds an **`"Income"`** key — income rows look it up by name rather than falling
through to `"Other"`. **No emoji reaches the DOM at all** — the failed-load ⚠️ was the last one
and the cloud mark replaced it (§3.15); the browser suite asserts the failure state is
emoji-free.
⚠️ **The loader mark is the one inline SVG that does NOT inherit `currentColor`** — it names
`var(--loader-ink)` and `var(--sienna)` directly, because it is two-colour by design and
`currentColor` would flatten the sienna bar into the ink (§3.15).

**Motion tokens:** `--motion-wobble` (overshoot spring), `--motion-snap` (taps),
`--motion-wobble-nav` (nav only, ≈20% shorter). Under `@supports (transition-timing-function:
linear(...))` these become sampled damped-spring curves (wobble 320/ζ0.62 ~632ms; snap 700/0.85
~370ms; nav ~505ms), with cubic-bezier fallbacks.

- **Entrances:** hero first, tiles staggered by `nth-child`, txn rows via a per-row `--d`; all use `backwards` fill.
- **No-replay:** `renderedKey` (`year-month-dataStamp`) makes `calculateAndRender()` a no-op on revisit; `dataStamp` bumps per fetch. Genuine re-renders get `.no-entrance`; revisited tabs get `.settled` (pins child animations — `display:none → block` would restart them).
- **Value inertia:** `counterMemory` (keyed by `data-key` on `.counter-val`) animates from the previous value, not zero.
- **Mount-then-spring:** elements born at final state never animate — mount at the previous state, apply the real value one frame later.
- **Shared-axis tab slide:** `.axis-in-left/right` in `switchView()`. ⚠️ **`.container` must keep `overflow-x: clip`** — the transient `translateX` widens the document, then `position:fixed; right:0` bars size to the widened viewport and *sustain* it, which mobile zooms to fit. `clip`, not `hidden` (that kills vertical scroll/sticky).
- **`prefers-reduced-motion`:** zeroes motion tokens + stagger; the JS `REDUCED_MOTION` flag makes counters instant, sets `Chart.defaults.animation = false`, skips the typewriter, disables smooth scroll.
- **Loader:** the marker mark — **four** drawn bars on a baseline, tallest one sienna, **lifting** in sequence (0.8s, `translateY(-36px)`, a **200ms** quarter-cycle stagger — §3.15, which is where the two traps behind both numbers live). Reduced motion pulses the whole mark and clears `.lb`'s animation, which is what drops its `translateY` so the bars sit back down on the baseline.

### 3.3 Navigation — Today · Logs · Trends + detached FAB

Three text tabs in a 280×**56**px glass pill (4px padding, 4px gaps). Today is the landing tab.
`VIEW_ORDER = ['today','logs','trends']`; panes `#today-view`/`#logs-view`/`#trends-view`.

- **Slider math:** width `calc((100% - 16px) / 3)`; slot n = `translateX(calc(n·100% + n·4px))`, written only by `setNavSlider(n)` (n may be fractional). It is `top:4px; bottom:4px` (vertically elastic).
- **Haptics (2026-12-30):** `haptic(ms)` buzzes 15ms per tab tap or tab crossed in a slide, 25ms for the FAB. ⚠️ **Never call it from `switchView()`** — launch and retry use that; the user's route is `tapTab()`. It stays on under reduced motion (touch, not motion). ⚠️ Chrome refuses vibration until the first touch after launch has ended, so a slide made before any tap is silent.
- **Slide the bar to change page (2026-12-30, `wireNavSlide()`):** past `DRAG_SLOP` of horizontal travel the slider is **centred on the finger**, and the page follows the slot under it, live. It may start on any tab: the pressed tab becomes the page and the slider **glides** there (`translate`, `--motion-standard`) while `transform` tracks the finger untransitioned. Release springs home on `--motion-wobble-nav`.
  - ⚠️ **`setPointerCapture` only once the slide has started** — a captured pointer clicks the bar, not the tab, so an early capture kills mouse clicks. Taking it makes the pressed tab fire a bubbling `lostpointercapture`; only the bar's own ends a slide.
  - ⚠️ **The click after a slide is eaten in the capture phase**, and the flag is cleared at the next `pointerdown` — a long slide sends no click, so a stale flag would swallow the next tap. Keyboard clicks (`detail` 0) are never eaten.
  - ⚠️ **`touchmove` is `preventDefault`ed during a slide.** Without it Chrome reads a brisk release as a fling and drops any tap in the next ~200ms.
  - ⚠️ **`touch-action: none` on the bar, not `pan-y`** — a slide that drifts vertically would be taken by the page scroll.
- **FAB:** 56px sienna circle, 12px above the pill; `.bottom-bar` is a column stack anchored `bottom: calc(24px + env(safe-area-inset-bottom))`. **Tap opens the capture sheet — that is its whole behaviour** (§3.8), via inline `onclick`. ⚠️ **No gesture handling at all** (the slide belongs to the bar), and **do not add a press-and-hold without a way to verify it on hardware** — the long-press→camera accelerator was removed 2026-08-13 after three passes never made it reliable on a device (§6, §8).
- **`repaintNavCluster()` (2026-08-13)** works around a **Chromium/Android compositing bug**: returning from a camera intent, `.floating-nav`'s `backdrop-filter` holds a **stale snapshot**, and nothing invalidates it because **a cancelled camera fires no event**. `.floating-nav.repainting` drops the filter, a forced style flush applies it, two rAFs restore it. Wired to `visibilitychange` (visible only) and `pageshow`. ⚠️ **Deliberately not `will-change`** — permanently promoting the layer may entrench the stale snapshot. ⚠️ **Not reproducible locally**; the real symptom needs a device.
- ⚠️ **Derived numbers — re-derive ALL if the cluster moves (the pill's height is part of the cluster):** FAB center = **120px** + safe-area (24 bar + 56 pill + 12 gap + 28 half-FAB). Capture overlay `padding-bottom: calc(158px + inset)`; bloom `transform-origin: 50% calc(100% + 38px)` (158−120). `body` `padding-bottom: calc(172px + inset)`, `body.on-today` `calc(156px + inset)` (§3.5); toast `bottom: calc(160px + inset)`.
- **Touch targets:** `.icon-btn` and `.capture-send` are **44px** square (they share the `.capture-card` row — resize together or alignment breaks); `.btn` `min-height:48px`; `.type-toggle button` 44px; `.logs-tail` 14px padding (13px rendered 43px). ⚠️ **Day columns are the documented exception** — a seventh of the track, never grown, so ~42px *wide* at 390px; they meet the ≥44px-**tall**, whole-cell-hit-area rule instead (§3.6). ⚠️ **Measure targets with the sheet OPEN** — a closed overlay is `scale(0.08)` and reports 44px as 3.5px.
- **There is no header** (deleted 2026-08-11). `.header*`, `#header-monthnav`, `renderHeaderMonthNav()` and `.monthnav*` are gone. ⚠️ **It was silently doing two other jobs:** the **status-bar inset** in standalone PWA mode (now on `.container`, with `body.has-masthead` dropping it to 12px so it's never applied twice), and the **sticky offset** the Logs jump subtracted — that one is gone entirely (`stickyTopOffset()` deleted), since nothing at the top is sticky, and the jump itself went with the scroll readout on 2026-09-22 (§3.6).
- ⚠️ **`env(safe-area-inset-*)` is inert app-wide, and always has been.** The viewport meta has **no `viewport-fit=cover`**, so the UA insets the layout viewport itself and every `env()` resolves to **`0px`** — everywhere, including all the derived geometry above. Nothing is broken (the UA does the insetting), and the expressions are kept because they become correct the day the meta changes — but **"does it clear the status bar?" passes vacuously today**, and adding `viewport-fit=cover` shifts every derived number at once.

### 3.4 Month state — the masthead and the lift-off pill

**One contextual selector**, two representations: a **masthead** at the top of the pane, and a
**pill** that flies into the top-right corner as you scroll.

> **Governing principle: the masthead names the period, it never measures it.** No figure goes
> up there, on either representation. This settles every future request to put "budget left" in
> the corner — out of scope by definition, not by argument.

- `activeMonth`/`activeYear` are **pinned to the real current month at load** and never change. `viewMonth`/`viewYear` are shared by Trends and Logs and **never persisted** — every launch opens on now.
- **Per tab:** Today reads the **date** (`Monday` + `11 August` in `.sm`; pill `11 Aug`) and is **inert** — no caret, `tabindex="-1"`, `aria-haspopup="false"`, and `openMonthPicker()` refuses it. Today's period is a **day**, so the unit itself distinguishes readout from control. Trends and Logs read `MONTHS_FULL[viewMonth]` + year (pill `Aug 2026`) and open the picker.
- **Visibility, all three tabs:** show once `earliestDataMonth() !== null`. `body.has-masthead` must stay in step (it's what stops the double status-bar inset).

**The right slot** holds two mutually exclusive things: `#masthead-actions`, the **Logs** actions
(recurring glyph + export icon, moved out of the deleted `.logs-toolbar`, §3.6), and
`#masthead-brand`, the **Today** brand mark (§3.15). Trends leaves it empty. They are never both
up, so `space-between` still pins whichever one is visible to the right edge.

- **Logs-only via `hidden`:** `renderMasthead()` sets `mhActions.hidden = currentView !== 'logs'`. ⚠️ `.masthead-actions[hidden] { display: none }` is **load-bearing** — the base `display: flex` beats the UA sheet's `[hidden]` (same trap as `.pill[hidden]`). `hidden`, not opacity/visibility, because it also controls tab order.
- ⚠️ **`align-self: center`**, against the container's `align-items: baseline`. An icon button has no baseline, so baseline alignment drops it below the serif and **changes the masthead's height**, moving the title and re-deriving `--pill-travel`.
- **The brand mark is Today-only**, toggled the same way (`mhBrand.hidden = !isToday`), and `.masthead-brand[hidden] { display: none }` is load-bearing for the same reason.
- ⚠️ **No figures, still — but "tools only" no longer describes this slot.** The governing principle is about *measuring the period*, and a pig states nothing about it, so it is intact. But the mark is decoration, and it is the first decorative element in the app; it is here because it was asked for, not because the slot wanted filling. **A figure is still barred.**
- ⚠️ **38px and `align-self: center`**, under `.month-btn`'s 44px floor — so the month button still sets the masthead's height, and the height and `--pill-travel` are byte-identical on all three tabs. Asserted, with a negative control at 60px (§3.12).
- ⚠️ **The optical nudge is `transform: translateY(-5px)`, never a margin.** Centring on the flex row leaves the mark ~5px below the day text's optical centre, because the row is taller than the text. A margin would correct that by changing layout, and layout is precisely what must not move here; a transform is painted rather than laid out, so the height invariant holds by construction instead of by luck. −5px lands the pig's feet on the serif's baseline; −7px rides high.

**The lift-off.** `--p` is a registered `@property` number, 0 at the top of a pane → 1 at
hand-off, driven by a **scroll-driven animation on `body`** (`animation-range: 0 86px`), with a
`CSS.supports`-gated rAF fallback that attaches only where `animation-timeline` is unsupported.

- ⚠️ **NOT off the main thread.** Only transform/opacity/filter/backdrop-filter get the compositor; animating a *custom property* recalcs style every frame and re-resolves every `var(--p)` consumer. The win is "no JS", not "no work" — **keep the consumer list to the two elements it has**.
- ⚠️ **Never animate `font-size`, `height`, `top` or `left` on this timeline** — they reflow, and a reflow per frame stutters. The masthead **fades**; it does not shrink.
- ⚠️ **`animation` before `animation-timeline`** — the shorthand resets the timeline to `auto`, silently unhooking it and pinning `--p` at 1.
- `#masthead` is **`position: static`**, lives **outside `.container`**, and nothing up here is ever `position: fixed` (§3.2's overflow trap).

**The pill** (`#month-pill` in `#month-rail`):

- The **rail is a zero-height `position: sticky` strip** with `pointer-events: none` — the pill stays put with nothing fixed, at no layout cost, without the invisible band becoming a dead zone.
- **Travel, not cross-fade:** `--pill-travel` is measured at runtime by `syncPillTravel()`, walking **both `offsetParent` chains** (`absLeft()`) and subtracting `offsetWidth * 0.14` for the `scale(0.86)` about `transform-origin: 100% 50%`. ⚠️ **`offsetLeft`, never `getBoundingClientRect()`** — both elements are mid-transform every frame, so a rect measures the animation and feeds it back. Re-measured from `renderMasthead()`, on `resize`, and on **`document.fonts.ready`**.
- **38px tall, under the 44px floor** — acceptable *only* because the pill is never the sole route to anything. **Do not make the pill the only tappable representation.**
- ⚠️ **`pointer-events` is gated by discrete keyframes (`mh-pill-hit`, flipping at 40%) over a resting `none` in `.pill`.** The gate **must** live on the pill (the element receiving events), not in `body`'s animation list. ⚠️ **The resting value is the load-bearing half:** an animation beats a normal declaration, so keyframes win while the timeline *runs* — but a scroll timeline on a document too short to scroll is **inactive**, and an inactive timeline's keyframes don't apply at all. With `auto` at rest, a two-entry month parked a transparent 114px button across the corner eating every tap. **Never put that base value back to `auto`** (§8). `#masthead` carries the mirror (`mh-fade-out` at 74%, where `calc(1 - --p * 1.35)` hits zero) because a faded `static` element is still hit-testable.
- **`tabindex="-1"` permanently** — a pointer-only duplicate; without it Tab lands on a transparent button.
- **Reduced motion** drops `transform` on both, keeping opacity linked to `--p`.

**Gestures** (`wirePillGestures()`, `#month-pill` only, skipped when `.inert`): **swipe left =
next month, right = previous, long-press (500ms) = back to now.**

- ⚠️ **Button and swipe target on one element.** `DRAG_SLOP` (6px) separates them, and ⚠️ **the click after a committed swipe is EATEN in the click handler, never out-raced** — `click` is its own task and a `setTimeout(…, 0)` can lose to it. Same reason the picker opens **from that handler, not an inline `onclick`**.
- ⚠️ **`DRAG_CAP` is 12px and must stay below the pill's 16px right gutter** — the rail is outside `.container`'s `overflow-x: clip`, so a wider deflection widens the document (the mobile zoom trap). An idle `scrollWidth` check cannot catch this.
- **No separate bounce animation** — letting `.settling` settle back *is* the bounce, which also keeps the `animation` shorthand free for the `pointer-events` gate. ⚠️ **The `--drag` transition is scoped to `.settling`, never the base rule**, or every `pointermove` is smoothed and the pill lags the finger.

**`stepViewMonth(delta)`** — the swipe's only caller; returns whether the month moved.
⚠️ **It steps through `pickerMonths()` — months holding data plus the current one — not the
calendar.** With data in June and August but none in July, a swipe back from August lands on
**June**. The picker and the swipe are the only two doors and must agree (§8).

**`applyViewMonth(y, m)` is THE month-change handler** — picker, swipe and long-press all route
through it. **Fork:** on Trends → `calculateAndRender()`; on Logs → `renderLogsLedger()` plus a
scroll to the top, since 2026-09-22 a real filter (§3.6).

**Month picker** (`#month-overlay`, `openMonthPicker(trigger)`): the **ledger-list form** (each
row carries the month's spend and a proportional bar), reusing
`.modal-overlay.align-bottom.sheet-rise`. ⚠️ `.sheet-rise` is required — `.align-bottom`'s
`transform-origin` is FAB-anchored and this sheet opens from the *top*. `_pickerTrigger` records
which trigger opened it so `aria-expanded` lands there. **`pickerMonths()`** (memoised on
`dataStamp`) returns months **holding data plus the current month**, newest first, grouped by
year; future-dated rows excluded. ⚠️ The name is `pickerMonths()` — `monthTotals()` is taken.

**Per-tab scroll memory** in `switchView()` (`scrollMemory`). ⚠️ **Restore after
`calculateAndRender()`** — before it the pane is empty and the browser clamps to a short document.

### 3.5 Today tab

Order: **hero → two tiles → detail panel → budget-pace card.** **There is no glance line** —
`computeTodayGlance`, `todayGlanceHtml`, `#today-glance` and `.today-*` are deleted (§0).

- **Today is ONE PAGE — it does not scroll (2026-12-30).** `switchView()` sets `body.on-today`, which cuts the 172px list reserve to **156px** (FAB top 148 + 8) and drops the bottom spacing under the last card. Under **800px** of viewport height the cards also lose some air (spacing only, no type size). Fits from ~712px up with the two-line pace sentence. ⚠️ **Never `overflow: hidden`** — a shorter phone, or large system text, must still reach the last card. ⚠️ **A new block on Today breaks this**; re-measure with the `skewed` fixture. With nothing to scroll, the lift-off pill never engages on Today, which is fine because it is inert there.
- **Hero** (`.hero-card`, `#today-hero`): label **`Budget left`** (income − expense). **1.5px `--outline` border** (light) / `rgba(255,255,255,.22)` (dark) — deliberately heavier than every other card, so the hero reads as the focal point. Sub-copy "In the green" / "Watching the leak". **The hero has no chart** (deleted 2026-10-31): label, figure, sub-line, nothing else. `heroChart`, `heroBaselinePlugin`, `#hero-trend`, `heroLiveMonth` and `.hero-chart-*` are gone. The six-month bars carried no labels and no axis; the pace card below says where the month stands, and Trends holds the history. ⚠️ **There is no privacy blur toggle** — `toggleHeroPrivacy()`/`.value-hidden` do not exist; the only trace is `.hero-top` still being `space-between` with one child.
- **Tiles** (`#today-tiles`, 2-col grid): **`Income`** / **`Expenses`** on `--wash-income`/`--wash-expense`, with `▲/▼ X% vs last month` chips. ⚠️ **The income tile says `Income`, not `Budget`** — the hero 200px above says `Budget left`, and one word for two quantities was the collision. Element ids, the stored `'Income'` value and `INCOME_CATEGORIES` are unchanged. `.good` chips neutral, `.bad` red (§3.2).
- **Detail panel** (`#today-detail`, `todayDetailHtml()`): **`Median Daily`** (or `Average Daily`, see below) + **`Forecast`**, **always open** — the two figures are the point of the tile row, not a disclosure behind it. **No `#today-detail-trigger`, no `toggleTodayDetail()`, no `todayDetailOpen`, no `.tile-chev`** (removed 2026-08-31); the Expenses tile is a plain `.tile-block` again. It's the last child of the `.tile-row` grid spanning `1 / -1`; `#today-detail:empty { display: none }` still collapses it when `todayDetailHtml()` returns nothing. `data-key`s `today-avg`/`today-fc` (reused to preserve `counterMemory`, distinct from Trends `an-avg`/`an-fc`). `forecast > totalIncome` → both go `.overspend` red. **Nothing logged this month → an em dash in both slots**, deliberately not `.counter-val` — `RM 0.00` reads as a measurement of zero rather than the absence of one.
- **`todayForecast()` is THE forecast, and the only one the app computes** (§3.5a). The detail panel and the pace bar both read it, so they can never disagree. Memoised on `dataStamp` (like `pickerMonths()`) because it rescans four months and the panel is rebuilt from a click handler, not only from a render. **No `vs last mo.` chips** — a percentage against a projection is noise. Built inside `calculateAndRender()`, so the single `animateCounters()` sweep at its end covers it — the panel no longer needs its own.
### 3.5a Median Daily and Forecast — the canonical definition

Source: `docs/SPEC_MEDIAN_FORECAST_20260831.md`, decisions **D1–D9, locked**. Math lives in
`lib/alfred-core.js` (pure, TZ-proved in all four zones); `index.html` only adapts rows into it.

```
elapsed[]      per-day expense totals, day 1 → TODAY  (dailyTotals, upToDay)
history[]      the same for the trailing 3 complete months, POOLED

spendDays      = elapsed.filter(v > 0)            D2 — zeros excluded; the metric
spendDayRate   = spendDays.length / elapsed.length     means "a typical SPENDING day"
P90            = 90th pct of spendDays, LINEAR interpolation   D4
medianDaily    = median(spendDays.filter(v <= P90))            D3
bufferPerMonth = sum(history days > historyP90) / 3            D5

mean mode  ⇐  dayOfMonth < 8  OR  spendDays.length < 3         D7
             daily = mean(elapsed), rate = 1, label "Average Daily"
median mode  daily = medianDaily, rate = spendDayRate || 1, label "Median Daily"

forecast = spentSoFar + daily × remainingDays × rate + bufferPerMonth × (remainingDays / daysInMonth)
```

⚠️ **D3 is not optional.** Without the P90 cut the big days sit inside the median *and* inside
the buffer, and the forecast counts them twice.
⚠️ **D8 is not optional.** D2 makes the median a per-*spending*-day figure; multiplying it by
calendar days overcounts by exactly the zero days.
⚠️ **Only the unelapsed fraction of the buffer is added** — big days already logged this month
are inside `spentSoFar`.
⚠️ **Percentiles interpolate, never nearest-rank** — on a 10–20 value sample nearest-rank makes
P90 jump day to day, which moves the median and therefore the forecast for no visible reason.
- **Under 3 months of history the buffer is omitted entirely** — 0, no error, no warning banner.
  A month is "history" only if it holds rows, so a gap month means too little history.
- **The overspend strip fires LESS often than it used to. That is the correction, not a
  regression** — do not retune the threshold to restore the old rate.

- **Budget-pace card** (`#today-pace-block`, `renderLivePaceBar(totalIncome, totalExpense)`): caption `Day X of N` (or `No budget set this month`); a **Spent** row and a **Month** row, each `label | track | value%` (`.income-bar-row`, a `60px 1fr 52px` grid). Spent fills **sienna**, flipping to **red** once it crosses the Month line (`.income-bar-fill.spent.over`); Month is always `--outline` gray. A shared **dotted 2px "Today" line** (`.income-bar-marker`) crosses both bars at month-elapsed, with a bubble legend above (`.income-bar-wrap` reserves space via `padding-top: 36px`). Marker and bubble are positioned against the whole wrap but must align to the *track column* — `paceMarkerLeft(pct)` = `calc(72px + (100% - 136px) * pct)`. Closes on a **status strip** (`.income-bar-status`) flush with the card's bottom edge: an info glyph plus one sentence (`Your spending is outpacing the budget` / `…is on track and within budget`). ⚠️ **A third, middle sentence (2026-11-11):** when Spent% is past Month% but the forecast is still under budget, it reads `Ahead of an even pace, but on track to stay within budget` — the bars are a straight-line pace and the verdict is the forecast, and a bare "on track" under a visibly leading bar read as a contradiction. Neutral styling, like on-track; only `over` gets the fill. **The verdict still comes from the forecast alone** — this is copy, not a retuned threshold. **No ringgit figure** — the strip states the verdict, the bars carry magnitude. Same `over` boolean as the bar's colour flip, read from **`todayForecast()`** — the same call the detail panel prints, so the strip, the bar's red and the two figures can never disagree. **Only overspending gets a solid fill** (`--strip-over`, white text); on-track is transparent ground + `--on-surface-variant` ink with only a hairline top border. `--strip-over` is deliberately **deeper than `--semantic-expense`** (#D93A31 / #C0392F dark) — the semantic token is tuned for text *on* the surface and clears only ~4.0:1 under white. Full-bleed via negative margins (`20px -1.25rem -1.25rem`); bottom corners mirror `.card`'s asymmetric radius. **No strip in the no-budget state** — "within budget" with no budget is a false statement. `paceBarMemory` feeds the mount-then-spring.
- **Current-month-only:** the pace bar renders only for the real current month.

### 3.6 Logs tab

`renderLogsLedger()` → `#logs-ledger`: **static week rows** under month headers — label, entry
count, week spend total, day-column chart. It reads **all** the user's rows and scopes them
itself. The month chip never filters here; it jumps.

- **NO ACCORDION — locked.** No chevron, no `aria-expanded`, no press state, no `cursor:pointer` on the week header, **no inline week transaction list**. `toggleWeek()`, `expandedWeeks`, `logsSeeded`, `weekBodyHtml()`, `bindTxnRowClicks()` are **deleted**. A day column is the only drill-in. `txnRowHtml()` is kept as its own function so a future week-scoped sheet can reuse it.
- **Bucketing — weeks CLIP TO THE MONTH they render under.** `weekSpanFor(iso)` → `{y, m, startIso, endIso}` (the row's Mon–Sun week intersected with its own month); **`startIso` is the bucket key**. A week straddling two months renders **once under each** with only that month's days (`Jul 27 – 31`, then `Aug 1 – 2`). **Short weeks (<7 columns) at a boundary are correct, not a bug** — locked; don't re-litigate. `weekRangeLabel(span)` prints a bare `Aug 31` for a single-day clip. Month headers carry `data-ym="Y-M"`. Newest first; only weeks holding rows render. `weekMondayIso()` is gone.
- **An empty week is one line.** `zero = spend <= 0.005` adds `.empty-week`, swaps the figure for **`Nothing spent`** in neutral ink (`.week-total.zero`), and **skips `weekDaysHtml(wk)` entirely** — no chart, no dead tap targets. (`_weekSpend()` already excludes income, so an income-only week is exactly this case.)
- **Day columns** (`.week-days` → `.day-col` → `.day-col-track` → `.day-col-bar`): one per day in the clipped span. **Width is fixed and encodes nothing; HEIGHT carries the money** — share of the 48px track equal to that day's share of the week's busiest day. Width must stay fixed because **the cell is the only route to a day's transactions** (the horizontal-segment predecessor made a quiet day a 14px sliver). `flex: 0 0 calc((100% - 6*4px) / 7)`, **never grown**, so a 2-day week's columns align with a 7-day week's. `max-width: 64px` stops a wide viewport turning a 48px-tall column into a slab. Zero-spend days keep a **4px stub** and go `--outline-variant` gray. Income never enters a column. **The track is a visible slot** (`--wash-neutral` bg, `--shape-xs`, `--wash-hero` hover) — seven bars on a card read as a chart; seven bars in seven slots read as buttons. **Heights are per-week scaled, so columns are NOT comparable across weeks** — cross-week magnitude is the week-total figure. Mount-then-spring via `_dayHeightMemory` + `paintDayColumns()`.
- **Weekday labels:** single letters `M T W T F S S`, Mon-first, **`aria-hidden`** (the cell's own `aria-label` already names the day). Single letters so they can never wrap at 390px.
- **Tap targets:** each `.day-col` is a real `<button>`; **the whole cell is the hit area** — full width, the 48px track *and* the label, ≥44px tall. Never shrink to the filled portion. `aria-label` = day + figure (`Tue 4 Aug, RM 42.00`). `.week-days` is a labelled `role="group"`.
- **Day drill-in:** `openDaySheet(iso)` → the shared sheet (§3.14). Header = weekday + date, entry count, the day's **expense** total. Empty day reads `No transactions this day`.
- **Month scope — ONE month, the one `viewMonth`/`viewYear` name** (2026-09-22, reversing the append-only scope of 2026-08-09). `renderLogsLedger()` buckets every row of the user's, then draws that one month's block and nothing else. **Months never accumulate** — the reported bug was that a month you had already visited stayed on the page, so returning to it showed it stacked under everything since. `logsMonthsShown`, `_logsTotalMonths`, `loadOlderMonths()`, `logsScrollToMonth()` and `logsScrollToYm()` are **deleted**.
  - ⚠️ **All rows are still bucketed, only one month is drawn.** `_logsMonthKeys` (every month holding data, newest first) is what the tail reads to name the next month back — it cannot be derived from a block that isn't rendered.
  - **The month in view may hold no rows** — the current month before its first entry. That renders the header plus one line, `Nothing logged in September.` with the `box` mark (§3.15). It is the only way to reach that state, since `pickerMonths()` offers nothing else without data.
  - **Tail** (`logsTailHtml()`): a `.logs-tail` button reading `Earlier months — show June`, which **switches to that month** (`applyViewMonth`), or at the oldest, a `.logs-end` note (`Nothing logged before March.`). A dashed transparent boundary, not a filled button — a footer, not a rival to the FAB. `--tail-dash` is its own token because `--outline-variant` is pixel-identical to `--surface-container` in dark mode. `logsMonthLabel()` year-suffixes outside the current year.
  - ⚠️ **It steps to the next month BACK HOLDING DATA, not the previous calendar month** — the same list the picker offers and the swipe steps through, so the three doors onto a month cannot disagree (§8). With data in Aug and June and none in July, the tail names June. It is computed from the view's position in time, not an index lookup, because the month in view may not be in `_logsMonthKeys` at all.
  - **Entrance:** a month change sets `_logsEnterYm`, which tags that one render's block with `.logs-new`; **the flag is cleared after that render**, so an optimistic write does not replay it. Neither `.settled` nor `.no-entrance` targets `.month-header`/`.week-row`.
- **The pill is a SELECTOR on Logs, exactly as on Trends** — `applyViewMonth()` re-renders the ledger and lands at the top of the new month. It re-renders directly rather than through `calculateAndRender()`, so the `renderedKey` early-return can't swallow the switch. ⚠️ **`renderedKey` for Logs keys on `viewYear`/`viewMonth`** (Today alone keys on `activeMonth`) — pinned to `activeMonth` a tab switch would repaint the month you left.
- **The scroll readout is GONE** (2026-09-22). `SPY_LINE`, `LOGS_PARK`, `spyResolve()`, `wireLogsSpy()`, `suppressSpy()`/`releaseSpy()`, `_jumpClamped` and the `IntersectionObserver` are deleted — with one month on the page there is no position to read, only a selection. ⚠️ **A one-month ledger is usually too short to scroll**, so the lift-off pill rarely engages on Logs; the masthead is the month's representation there, which is why the pill may never be the sole route to anything (§3.4).
- **Export FOLLOWS the month in view.** `openExportModal`/`exportCSV` scope, filename, error copy and `#export-month-label` read **`viewMonth`/`viewYear`** — which on Logs is now the month being drawn. Intended and asserted.
- **Toolbar — GONE**; the recurring and export icons are in `#masthead-actions` (§3.4). `#logs-view` starts with `#logs-ledger`.
- Recurring-written rows carry a quiet `.txn-auto` **"Auto"** marker (from `Source === 'recurring'`).
- `CAT_COLORS` + `CAT_ICONS` live at module scope.

### 3.7 Trends tab

Everything computes from `viewMonth` (`vRows`/`vIncome`/`vExpense`/`vCatData`). Order: insight
strip → tiles (closed months only) → archive card slot → **donut → spending patterns** →
cumulative line. The donut (`#category-card`) and cumulative (`#cumulative-card`) cards are
**separate full-width blocks**, not a two-up grid. Blocks are spaced **12px**; `#cumulative-card`
closes on the 1.5rem section break.

- **Insight strip** (`#trends-insight`, `.insight-card`, "What I noticed"):
  - **Deterministic engine** (`computeInsightNarrative()` → `renderTrendsInsight()`): fact builders — `_insightPace` (MTD vs same point last month; whole-month vs prior for past months), `_insightCategory` (3-month monotonic climb, or ≥40% jump/drop vs recent average, ≥RM30 guard), `_insightRecurring` (~monthly repeating descriptions across ≥3 months, CV ≤ 0.2, annualized), `_insightWeekend`, `_insightStreak`, `_insightComposition`, `_insightDistribution`. Each returns `{family, score, text}`. Guards: <5 expense rows → "log a few more days"; no strong candidate → "steady month". **Numbers are computed, never guessed.**
  - ⚠️ **COVERAGE, NOT RANKING (2026-08-31).** The strip sits above four charts and reads as a note about them, so **each chart contributes at most one line, in the order the charts appear below**: `category` (donut) · `timing` (calendar) · `distribution` (curve) · `pace` (cumulative), via the `CHART_BUILDERS` table. A builder still returns `null` when it has nothing true to say — coverage never manufactures a line. `_insightRecurring` is **not** a chart, so it is a bonus line taken only when fewer than 3 charts spoke; four sentences is the ceiling.
  - ⚠️ **Novelty rotation is now ORDERING-ONLY.** `familyPenalty` breaks ties between two builders competing for the same chart's slot; it can no longer drop a chart's line, which is what it used to do and would now leave a chart unexplained. Deliberate narrowing — don't "restore" it.
  - **`_insightDistribution`** reads the same clipped window as the curve, and returns `null` under 3 spending days or when the average is within 15% of the median.
  - **Novelty rotation:** recent families penalized (`localStorage` per user, last 5 gens, decaying) so the mid-tier rotates. Only genuine live-month renders record history.
  - **LLM phrasing:** POSTs `{key, action:'insights', facts, month}` → `{narrative}`; `styleInsightText()` escapes then re-bolds figures. Fully guarded: 10s timeout / non-200 / error → deterministic text. `insightCache` keyed `user|viewYear|viewMonth|dataStamp|families`; `insightToken` drops stale responses. `INSIGHTS_ENDPOINT` = `APPS_SCRIPT_URL`; blank it to force deterministic-only. Past months never POST.
  - **Typewriter reveal:** `typewriteInto()` sets real innerHTML then types over the text nodes (rAF, `clamp(chars·14ms, 500, 1900)`). Reduced motion → instant.
- **Tiles** (`#trends-metrics`): **closed months only** — a past month shows `Average Daily` + `Total Spent` actuals; on the live month it's emptied and `display:none`. `.tile-block.neutral-block` uses `--outline-variant` border + translucent `--wash-neutral` (a flat `--surface-container` fill was pixel-identical to that border in dark mode).
- **Spend-card slot** (`#income-bar-card`): **hidden on the live month** (Today owns the pace bar); closed months show the **archive card** (net, top category, days logged X of N, quiet pace verdict).
- **Cumulative line:** current cumulative in **sienna** (read from `--sienna`; the legend's `.pill-dot-this` matches) vs viewMonth−1 reference in outline gray (`#6C757D`/`#ADB5BD`) — reference, not warning. Sienna replaced the near-white/near-black ink 2026-10-02: that ink reads on one ground only.
  - ⚠️ **Canvas colours are baked in at render time; the CSS follows the theme live.** A theme flip with the app open (an OS auto-switch) left the dark-theme white line and dark grid on a light card. A `prefers-color-scheme` `change` listener (beside `applyLocalRender()`) clears `renderedKey.today`/`.trends` and re-renders. Asserted both ways; the chart stub records instances in `window.__charts` for it.
- **Donut + category breakdown** (`#category-card`): a **segmented donut** (`doughnut`, `cutout:'70%'`, `radius:'92%'`, `spacing:6`, `borderRadius:12`, `borderWidth:0`) in a 260px container, month expense total in the hole, ranked list below.
  - **Nothing is drawn on the canvas but arcs.** `pieLabelsPlugin` and `variableRadiusPlugin` are **deleted**; Nothing is registered with `Chart.register()` — the hero's baseline plugin went with the hero chart (2026-10-31). `layout.padding` is `4` (52/36 existed only for callouts). `variableRadius` was also wrong on a ring — it scaled `outerRadius` but not `innerRadius`, making thickness vary per segment.
  - **A single category is a full circle, so it has no ends** — both `spacing` *and* `borderRadius` guard to `0` (`vCatData.length > 1 ? … : 0`). `borderWidth:0` also retires a latent bug: `borderColor: 'var(--surface-container-low)'` never worked, since canvas 2D can't resolve a CSS custom property.
  - **Centre total is an HTML overlay** (`.donut-center`), not canvas text — so it gets the UI font, theme tokens and `.counter-val` inertia (`data-key="an-cat-total"`). ⚠️ The render **wipes `#donut-container.innerHTML`** each pass, so the overlay must be re-injected in that same statement.
  - **List** (`categoryBreakdownHtml()` → `#category-breakdown`): icon chip (`.txn-icon-chip` + `hexToRgba(hex, 0.12)` **and `color: hex`**), name, `X% of total`, amount, share bar in the category's hue (`.cat-bar`). Bars scale to **share of total**, matching the printed percentage — not share of max, which would always fill the top row. Shares print one decimal below 10%. Bars mount at `width:0` and get real width one frame later.
  - **Tap a category → the shared drill-in sheet** (§3.14, `openCategorySheet(cat)` → `txnsForCategory(cat, year, month)`, highest amount first). Scope is `viewMonth`/`viewYear`, matching the ring. `txnsForCategory` reuses `_expenseRowsFor()` so the sheet and the donut can't disagree.
  - **The tap lives on the list row, not (only) the arc.** Each `.cat-row` is a real `<button>` — full width, ≥44px, with a `.cat-chev` affordance — because the list holds the labels and a 0.1% category is a few degrees of arc but a full-width row. Arc taps work as a secondary path: `getElementsAtEventForMode(evt, 'nearest', {intersect:true}, true)`, gated on `canvas.id === 'donut'`, so a miss (the hole) stays a miss.
  - **Empty month:** `#donut-container` `display:none`, no overlay, list reads `No expenses logged this month.`
  - Layout: `.cat-card-body` is one column on a phone, `minmax(0,300px) minmax(0,1fr)` from 769px.
- **Category palette** (dataviz six-checks validated, light+dark): Food & Dining `#C2542D`, Transport `#0891B2`, Bills & Utilities `#D97706`, Shopping & Groceries `#2684FF`, Subscriptions `#6554C0`, Entertainment `#DB2777`, Other `#495057`. Semantic expense red is never a category.
- **Spending patterns** (`renderSpendingPatterns`, `#spending-patterns`): the `viewMonth` calendar as a cell grid tinted by **spend per day** on the sienna `hm-l0..l4` ramp. **Monday-first**, date numbers on each cell, **monthly-only** (the Weekly/Monthly toggle was removed). Self-scaling: `level = ceil(spend / maxSpend × 4)` over the busiest non-future day (`hm-l0` = zero, `hm-future` = dashed). A `.sp-chip` reads `Month Year • N days • ↗/↘ RM total`, with the average on **its own line** (`.sp-avg`) — as a fourth clause it wrapped at 390px. **N = `elapsedDays`** and **avg = total ÷ elapsedDays**, so the live month divides by days-so-far and a closed month by the full month. ⚠️ **This stays a MEAN and no longer matches the Today tile** (which reports a median, §3.5a) — it is the month's total spread over its days, printed beside that total, and the old to-the-cent parity claim is retired. Arrow valence follows spend delta (up = red, down = green), omitted with no prior data. `.sp-legend` shows the ramp. Expense rows only, active-user-filtered.
  - **Day numbers use `--on-surface` on every step.** They used to flip to `#F5F5F2` on `hm-l3`/`hm-l4` at **2.01:1**; the deleted rule is not to come back.
  - **The live month CLIPS THE FUTURE** (on the 10th, 22 of 31 cells were dashed placeholders). ⚠️ **The clip applies to the RENDER, not to `days`**: `const cellDays = isCur ? days.filter(d => !d.future) : days;`. Mutating `days` in place breaks two things — a future-dated expense vanishes from the chip's total while Today's tile still counts it, **and on a closed month `clipped` IS `days`, so `days.length = 0` renders ZERO cells.**
- **Spend distribution** (`renderSpendDistribution`, `#spend-distribution`, between the patterns grid and `#cumulative-card`): the month's spending-day amounts as a **smoothed filled area curve**, with dashed **Median** and **Mean** reference lines, each carrying its figure. It exists to make the skew legible — it is the visual explanation for why the Today tile reports a median (§3.5a), **not a standalone analytic**.
  - ⚠️ **A distribution, so the Y axis is a DAY COUNT, not money.** That is exactly why there are no bars: the *length = money* rule (§3.2) is honoured by not using the mark it governs (D9). The Y axis is unlabelled; sienna reads as intensity, and nothing on this card is ever semantic red.
  - ⚠️ **NOT a bell curve.** The asymmetry IS the finding — never fit or force a symmetric distribution.
  - ⚠️ **The second line is the AVERAGE, not P90** (changed 2026-08-31, superseding the source spec's §6). A percentile explains nothing to a reader who doesn't already know what one is; *typical day vs average day* **is** the skew, in words. **P90 still does its real work** inside `spendProfile`/`computeSpendForecast` (D3/D4 untouched) — it is simply not drawn, and the word appears nowhere on the card.
  - ⚠️ **`spendDayMean`, not `meanDaily`.** The card's average divides by **spending** days, matching the median beside it; the Today tile's `Average Daily` divides by calendar days. Two different figures — `DIST_NOTE`'s "across those days" is what says which one this is, and is load-bearing for that reason. Multiplying `spendDayMean` by calendar days is the D8 trap.
  - **The lines carry their real names; `DIST_NOTE` teaches them.** ⚠️ It is a **static string** — do not interpolate `dist` back into it. The labels already carry the figures, and re-quoting them turned the sentence into a caption instead of an explanation. Being static is also why there is no "the two are close" branch any more: *"usually higher"* is already hedged correctly for a flat month.
  - **`P90` and `percentile` stay off the card** (2026-08-31, second pass). Those are not interchangeable with `Median`/`Mean`: a percentile is the one term the sentence cannot explain in passing, whereas median and mean each take half a clause.
  - ⚠️ **The live month is CLIPPED at today**, same as `todayForecast()`. The card explains that tile's median, so it must be drawn from the same days or it marks a median the tile does not print. `distributionBuckets()` also takes the median **over days at or below P90** (D3) for the same reason.
  - **Inline SVG, no Chart.js** — 14 bucket points is a trivial path, the labels stay real DOM (§8), and it needs no fourth chart and no new id-gated canvas plugin.
  - ⚠️ **The curve RISES (`distRise`); it is never drawn with `stroke-dasharray`.** Under `preserveAspectRatio="none"` with `vector-effect: non-scaling-stroke`, Chrome lays the dash pattern along the **device-space** path while `stroke-dasharray` stays in user units — the two disagree by the viewBox scale and a "solid" line renders as chunks with gaps. `pathLength` does **not** reconcile them.
  - **Reference labels are anchored to their own lines** (`.anchor-start`/`-mid`/`-end` flip which end is pinned near the card edges) — a label nudged away from its line labels the wrong value, and one pushed past the edge is the mobile-zoom trap. ⚠️ **The labels ALWAYS sit on two rows — `Mean` on top (`row1`), `Median` below (`row2`)** (2026-11-11). The old rule stacked only when the lines were <18% apart, and a percent gap cannot know how wide the labels render: lines ~20% apart still overlapped on a phone. Two fixed rows cannot collide at any gap.
  - `--dist-wash` has **separate light and dark values** — sienna at 0.18 all but vanishes on `#121212`.
  - **Empty state: fewer than 3 spending days** → one line of copy, no axes, no partial curve. Half a curve would read as a finding.
- **The archive shelf is DELETED.** `#month-shelf`, `renderArchiveShelf()`, `.shelf-*` are gone; the picker supersedes it. ⚠️ **Two different things are called "archive":** the closed-month `archiveCardHtml()` in the `#income-bar-card` slot **stays**, as does the Logs `.logs-tail` (which since 2026-09-22 steps the selector back one month — §3.6). If unsure which you're looking at, stop.

### 3.8 Capture flow (FAB → sheet → parse → confirm)

- **Capture sheet** (`#capture-overlay`, `.modal-overlay.align-bottom`) floats above the nav pill. Closed state is `scale(0.08)` + full radius with `transform-origin` at the FAB center (§3.3), so the FAB blooms into it.
- **There is no FAB long-press.** `wireFabGestures()`, `openCameraDirect()`, `FAB_LONG_PRESS`, `_fabCameraShortcut` are gone. **The camera is the camera button in this sheet.** ⚠️ **Removed for reliability, not taste** — see §6/§8: the gesture's outcome is decided by main-thread timing, an off-main-thread platform long-press, file-chooser activation rules and camera-intent latency, and the render loop models none of them, so three green suites said nothing about the only environment where it broke.
- **Row order: camera · input · clip · send** (2026-09-22). Camera button → `#capture-camera-file` (`capture="environment"`), sitting LEFT of the input; clip button → `#capture-gallery-file` (bare `accept="image/*"`), right of it. Both feed `handleCaptureFile`; photos downscale to ≤1280px JPEG q0.82 before base64. ⚠️ **The order is markup only** — no CSS or JS keys on position, and each button's `onclick` names its own input by id, so a reorder that dragged the wrong handler along would silently send one icon to the other picker. Both facts are asserted (§3.12), the order with a negative control.
- **Photo + comment:** a photo parks as `pendingImageB64` with a removable `.capture-attach` chip so a note can be typed; send submits both, note as `caption`. Survives close/reopen until sent or removed. Placeholder `"Coffee RM8"` is set in markup **and** in `clearCaptureAttachment()`.
- POSTs `action:'parse'`; **the receipt prints in `#capture-parse` while the request is in flight** (§3.15); 25s timeout; notes/errors in `#capture-note` (persist to next open, cleared on new parse).
- ⚠️ **A non-JSON reply is a TRANSPORT miss, not a bad parse — and it retries once.** Apps Script answers a POST with a 302 to its echo URL; a failed handshake follows that as a GET onto `/exec`, returning `doGet()`'s `Project Alfred Apps Script is running.` in place of the JSON. `postParseOnce()` reads `res.text()` and parses it, throwing a `transport`-tagged error on a non-JSON body or a non-ok status; `parseCapture()` retries **once**, each attempt with its own `PARSE_ATTEMPT_MS` (25s) budget. ⚠️ **Only transport retries.** A backend `{error:…}` is a real answer (retrying burns another LLM call) and an `AbortError` may still be running server-side — a second 25s wait is worse than the message. ⚠️ **The retry can double-bill one capture** (the lost echo may mean `doPost` already ran); at ~$0.0004 a text parse that is the right trade, but it is why the retry is one and not a loop.
- ⚠️ **A tap in the capture row must never blur the input.** Every `#capture-card` button gets a `pointerdown` listener that calls `preventDefault()`. On a phone the blur dismisses the keyboard, the viewport resizes **under the finger**, and the button has moved by the time `click` is dispatched — so the first tap only closed the keyboard. `preventDefault()` on `pointerdown` suppresses the focus change while the activation behaviour still fires `click`, so the inline `onclick`s are untouched. ⚠️ **Scoped to that row** — it is the only place a control sits beside a focused field.
- ⚠️ **The sheet clears the keyboard because of the VIEWPORT META, not its padding.** `interactive-widget=resizes-content` makes the soft keyboard shrink the **layout** viewport, so the `position: fixed` overlay shrinks with it. Under Chrome's default (`resizes-visual`) only the *visual* viewport shrinks, the overlay stays full height, and the send button — **252px** above the layout-viewport bottom — sits behind a ~300px keyboard. ⚠️ **`interactive-widget` is not `viewport-fit`**: `env(safe-area-inset-*)` stays `0px` and none of §3.3's derived numbers move. Both halves are asserted, the second with an explicit `not.toContain('viewport-fit')`.
- ⚠️ **With the keyboard up, the sheet sits on it — the 158px reserve drops to 12px.** The nav cluster the reserve clears is behind the overlay (z 200 over 100), so keeping it floated the sheet over empty space. `syncKeyboardState()` toggles **`html.kbd-open`** when `innerHeight` falls **>150px** below the tallest height seen at this width (a URL bar is ~56px; a width change is a rotation and resets the baseline). It keys on `innerHeight`, so it depends on `interactive-widget=resizes-content`. Applies to every `.align-bottom` sheet. Asserted, with a negative control.
- ⚠️ **With the keyboard up, the receipt prints SMALL, in a row beside its copy** (38×48, `.kbd-open .capture-parse`). The keyboard leaves the sheet ~450px and the 118px column had only 12px to spare, so on a phone `Enter manually instead` fell off the sheet behind a scrollbar. Same drawing, same animation. Asserted at a 400px viewport (no sheet overflow), proved to fail without the rule.
- ⚠️ **A thrown JavaScript message is not copy.** `captureErrorNote()` is the only place the note is worded: abort → `That took too long`, transport → `Could not reach Alfred just now`, backend error → its own text. `res.json()` used to put its own parser diagnostic on screen.
- ⚠️ **Exactly one busy indicator, and which one depends on the motion setting.** The receipt **replaces** the send-arrow spinner — two of them a centimetre apart is noise. Under `prefers-reduced-motion` the receipt goes still, so the spinner comes back; **that branch is now the only place the spinner's CSS lives**. Never both, never neither — asserted both ways (§3.12).
- **`setCaptureBusy()` is the single hook** for both halves, and `parseCapture()`'s `finally` already covers success, error and the 25s abort — so the receipt cannot be left printing behind an error message.
- **`Enter manually instead` is styled as a fallback** (`.capture-manual`) — an underlined text button, not a `.btn`, which outranked the capture field the sheet exists for. Still a 44px target. ⚠️ It **replaced** its `.modal-actions` wrapper rather than sitting inside it (the rule carries its own `margin-top`).
- **Confirm flow:** 1 txn → the normal txn modal pre-filled ("Confirm entry", saves via untouched `saveTxn()`); N txns → `#review-overlay` (editable amounts, removable rows, sequential "Save all"; saved rows leave the list so retry can't duplicate).
- **A receipt photo should come back as ONE entry at its total** — enforced server-side by `RECEIPT_PROMPT` (§2), which **needs a redeploy** (§4). The client carries the fallback for when the model still splits: **`Combine into one entry`** (`#review-combine-btn`, `combineReviewRows()`) in the review sheet. ⚠️ **Offered on `web-image` only, 2+ rows, all rows the same type** — a text capture's several entries are distinct purchases and summing them would be wrong, and a mixed Expense/Income set sums to nothing meaningful. The gate is re-evaluated in `renderReviewList()`, so removing rows down to one withdraws the offer. ⚠️ `.review-combine[hidden] { display: none }` is **load-bearing** (base `display: block` beats the UA sheet's `[hidden]` — same trap as `.masthead-actions`, §3.4). It **closes the review sheet and hands one entry to `openTxnModalPrefilled()`** — the only place amount, category, date and description are all editable, and the one-trap rule (§3.9) requires the close anyway. ⚠️ **Category comes from the LARGEST row, not the first** — a RM 90 grocery run must not file under its RM 2 plastic bag. Styled `.review-combine` (underlined text, like `.capture-manual`), never a `.btn`: `Save all` is still the sheet's primary action.
- **Sources:** capture-confirmed adds carry `'web'`/`'web-image'`; plain FAB adds send `'dashboard'` (`pendingSource` resets on every plain modal open — `openManualFromCapture()` preserves it).

### 3.9 Modals (txn, review, export)

All overlays are `role="dialog" aria-modal="true" aria-labelledby=…`, and open with class `.open`.

- **Focus:** `trapModalFocus(overlay, initial)` remembers the trigger, moves focus in (`preventScroll`), confines Tab/Shift+Tab; `releaseModalFocus()` restores. **No auto-pop keyboard** — txn modal and capture sheet focus the sheet element itself (`tabindex="-1"`, `outline:none`), not a field.
- **Escape:** one global keydown, a **hardcoded chain** — backs out of the delete confirm first, else closes whichever overlay is open. ⚠️ Every new overlay has to be added to it by hand.
- **Txn modal:** title `Log a transaction` / `Edit a transaction` (`openTxnModalPrefilled` uses `Confirm entry`). Type toggle reads **`Expense / Income`** — **not `Budget`** (the `#type-income-btn` id, the stored `'Income'` value and `#recur-type-income-btn` are unchanged). ⚠️ **The active segment is `--on-surface`, not red** (§3.2). `.btn-primary` is sienna with white text. **In-modal delete confirm:** outline-red Delete (`askDeleteConfirm()`) escalates to a solid-red confirm row; `cancelDeleteConfirm()`/`resetDeleteConfirm()` restore (also on open/close); `deleteTxn()` assumes intent confirmed.

### 3.10 Optimistic writes

Add/edit/delete/review-save mutate `allRows` locally and re-render instantly (no loader), then
POST in the background and fold in server truth via a **debounced reconcile**
(`reconcileFromServer`, 1.5s after the POST). Reconcile keeps optimistic rows the `read` has not
returned yet, honors optimistic deletes it still echoes, and de-dups **UID first,
content-signature second**. Failures roll back and surface a neutral **toast** (`#toast`,
inverse-surface — not red). Client sends `clientUID()` with every add. Optimistic rows carry the
same ISO `yyyy-MM-dd` date the `read` action returns, so optimistic and reconciled rows format identically.
`readSheet()` retries a transport miss once, like parse (§3.8); a write refused as `unauthorized` goes through
`writeFailToast()` (and `recurErrorText()`), which say the link is out of date instead of blaming the connection. Only failure paths are reworded — `showToast()` itself never rewrites a message.

### 3.11 PWA shell (push retired — Phase F)

`manifest.json` plus **`sw.js`** are the whole PWA shell. The manifest carries the identity and
the icons; the worker (below) carries installability.
**Three icon entries, ONE framing.** `icon-192.png` and `icon-512.png` are
`purpose: "any maskable"`; `icon-64.png` is the tab favicon (stripped variant, `any`).
⚠️ **A launcher masks whatever icon it picks, INCLUDING a `purpose: "any"` one.** This was found
on a real device: a full-bleed `any` icon at 1.22 came back from an Android home screen with the
coin, legs and tail cropped off, while the correctly-sized maskable file sat unused beside it.
There is therefore **no full-bleed framing to be had** — the art is scaled once to sit inside the
mask and both purposes are declared on the one file. Separate `icon-maskable-*.png` files are
**deleted**; do not reintroduce them for this drawing. The scale and how to re-derive it are in
§3.15. `background_color` is the paper `#FFFCF8`.
⚠️ **The manifest has NO `theme_color`, on purpose (2026-12-30).** An installed Chrome app paints
Android's **bottom system bar** in it — one fixed value for both themes, and the page's
`theme-color` metas do not reach that bar. Sienna there was a sienna strip under every tab. With
none set, Chrome falls back to its own light/dark bar. The two metas in `index.html` still colour
the status bar and must equal `--surface`. Asserted. An existing install picks a manifest change
up late (Chrome re-mints it in the background); reinstalling is the quick way.
**`sw.js` — one service worker, and it caches NOTHING** (added 2026-09-06). It exists for one
reason: **an Android install that is not a real PWA install becomes a bookmark shortcut, and a
shortcut is drawn with the installing browser's badge over the icon's corner.** A registered
worker with a real fetch handler is the one install-criteria box a static page does not tick by
itself. ⚠️ **The fetch handler is a deliberate pass-through (`respondWith(fetch(e.request))`) and
must stay one** — a cache here would pin the user to whatever `index.html` they installed on, and
the app has no version handshake to break that with. Adding a cache means also adding a version
and an activate-time cleanup; half a caching strategy is worse than none. Registration is
guarded on `location.protocol === 'https:'` and swallows its own failure, so `file://` and any
browser without SW support are unaffected — and so a pass-through worker never sits between
`page.route` and the GViz mock in the localhost browser harness (§3.12), which is why those
checks read the files rather than registering one. Offline is **out of scope** — the ledger is a Google
Sheet, so an offline shell would render its own error state. ⚠️ **The badge is a BROWSER
question first.** On Android only Chrome reliably mints the WebAPK that makes a home-screen icon
badge-free; Brave and most other engines install the same manifest as a badged shortcut. The
worker removes the app's half of the problem, not the launcher's. **`manifest.json` carries
`"id": "./"`**, which resolves to `start_url` — set explicitly so a future `start_url` change
cannot silently re-identify the app and orphan every existing install.
(`firebase-messaging-sw.js` is still deleted — that one did push display and PWA presence with
**no** fetch handler, which is exactly why it never solved this.) **No push client** — bell, `togglePush()`,
`initPushUI()`, the Firebase SDK import, `FIREBASE_CONFIG`, `FCM_VAPID_KEY` and
`localStorage('alfred_push_token')` are all gone. How push worked is preserved in §8.

### 3.12 Verification loop + the committed test layers

**Three layers, three questions.**

| Layer | Question | Committed? |
|---|---|---|
| Render loop (`alfred-verification` skill) | "Did this change do what I meant?" | No — written per pass, thrown away |
| `verify` skill (`.claude/skills/verify/run.sh`) | "Can I prove it — screenshots + perf score?" | Runner yes; its per-change checks no |
| `test/` | "Is the logic still true?" | Yes |
| `test/browser/` | "Does the app still boot, render, and open what it should?" | Yes |

```
lib/alfred-core.js         pure core — no DOM, no fetch, no clock read
test/alfred-core.test.js   36 tests, node --test, zero dependencies
test/run.sh                the same suite in four timezones

test/browser/helpers/app.js   openApp() — mocks the sheet, stubs Chart.js, pins the clock
test/browser/fixtures/        GViz mock (deliberate month gap) + Chart.js stub
test/browser/smoke.spec.js    95 checks, 2 projects (390 light-reduced / 900 dark-motion)
```

**`test/` (pure logic):**
- **Run `./test/run.sh`.** ⚠️ **One timezone is not a run** — reverting the date fix fails **13 tests at `America/New_York` and zero at `Asia/Kuala_Lumpur`**. Anything that buckets a row by month or day must be proved in both directions.
- ⚠️ **The timezone list lives in `run.sh` only** — a CI matrix would be a second copy of that list (§8's "two doors" trap). The log names the failing zone.
- ⚠️ **`run.sh` is deliberately NOT fail-fast** — *which* zones fail is the diagnosis. **Green at `Asia/Kuala_Lumpur` + red west of UTC = a date parse**; all four red = ordinary broken logic.
- ⚠️ **`node --test test` does not work** — the bare directory resolves against the module loader and dies with `MODULE_NOT_FOUND`. `run.sh` globs `*.test.js`.
- **`lib/alfred-core.js` loads twice:** a `<script src>` in `index.html` **before** the inline block (⚠️ **no `defer`**), with a UMD-lite wrapper assigning onto `globalThis`; and `module.exports` under Node. Side effect: core functions ARE on `window`, unlike the inline script's top-level `let`/`const`.
- **`MONTHS` lives in core**; `MONTHS_FULL`, `WEEKDAYS_MON`, `DAYS_FULL` stay inline.
- **What belongs in core:** if it needs the DOM, the network or the wall clock, it stays in `index.html`. "Today" is always passed in.

**`test/browser/` (browser level):**
- **`openApp({ fixture })` picks the sheet.** `default` is the original one — its deliberate July gap and its `Aug 2026` export label are load-bearing for the first 26 checks, so a spec needing different data **adds a fixture to `FIXTURES`, never edits that one**. `skewed` (`gviz-fixture-skewed.js`) exists for §3.5a: 12 August spending days with two outliers, three complete prior months so the buffer applies, and an income that sits **between** the mean projection and the calibrated forecast — so the pace strip reads "on track" only if it is using the new figure. Keep that gap, or those checks stop proving anything.
- **The harness is the reusable part; the assertions aren't.** `openApp()` is what used to be rewritten each session. A new check adds an assertion, not new plumbing.
- **CI:** `.github/workflows/browser-tests.yml`, separate from the zero-install `tests.yml` so a browser-tooling failure can't be mistaken for a core-logic one. **`@playwright/test` is pinned exact**, not a range, so CI fetches the browser this suite was verified against. ⚠️ **The runner is pinned too (`ubuntu-24.04`, 2026-11-11)** — `ubuntu-latest` moved to 26.04, which Playwright 1.56.1 cannot install Chromium on, and the job died at setup with no test run. Move the runner and the Playwright pin together.
- ⚠️ **`page.emulateMedia()` before `goto()`, not the `reducedMotion` context/project option** — the option didn't reliably reach `matchMedia()` before the app's script ran. Matters because the app reads `matchMedia('(prefers-reduced-motion: reduce)')` **once**, into `REDUCED_MOTION`, at script-parse time (§3.2, §8).
- The masthead-corner checks are a **permanent regression test** for the pill `pointer-events` bug (§3.4) — proved to fail against the pre-fix CSS before being trusted. ⚠️ **The lifted-pill check runs on Trends, not Logs**: it needs a document tall enough to scroll, and a one-month Logs ledger usually isn't (§3.6). It asserts the page scrolls before it asserts anything about the pill — a short page leaves the timeline inactive and the check passes vacuously.
- The **Logs month-filter checks** are the floor under §3.6's one-month ledger: one `.month-header` on load, the tail swapping rather than appending, a revisited month showing alone, and export following the month in view. Three of the four were proved to fail against the pre-change `index.html`; the fourth (opens on the current month) passed either way, since the old default scope was also one month.
- The **loader-mark checks** are the same kind of floor for §3.15, and cost one round of the same lesson: the first draft read `svg.querySelectorAll('[stroke]')`, which searches DESCENDANTS ONLY, so a `stroke` on the `<svg>` root — the worst version of the regression, since every child inherits it — passed the negative control. ⚠️ **Test the root as well as its descendants.** Both controls (root, and one path) now fail; the shipped markup passes.

- The **soft-keyboard checks** cost the vacuity lesson twice in one pass (§8). A **dispatched** `pointerdown` does not move focus, so the synthetic version of the focus check passed against the broken code — it has to be a real `page.click()`, which opens a file chooser and needs a `filechooser` handler. And `setViewportSize()` shrinks the layout viewport **whatever `interactive-widget` says**, so the short-viewport check can never be a control for the meta tag; it is kept and labelled as a geometry floor instead. The two that are real controls were proved to fail.
- **The bottom-bar checks use real touches (CDP `Input.dispatchTouchEvent`, `hasTouch`).** ⚠️ Touch moves land on the next frame, so wait two frames before reading; ⚠️ Chrome withholds touch moves under its own ~15px slop, so the 4px wobble is proved with the mouse; ⚠️ `page.evaluate` counts as a user gesture, so it cannot show that vibration is refused.
- ⚠️ **Nothing here tests a real keyboard.** The suite proves the mechanism (focus is retained, the click still lands, `env()` stays inert); the device outcome follows from it. Same standing limit as every other touch behaviour (§8).

**`verify` skill (after every UI change).** `run.sh` screenshots all three tabs and the capture
sheet in both projects, records a Chrome trace with real Chart.js (fetched from npm — the CDN is
blocked in cloud sessions), and scores it against five budgets in `verify.spec.js`; **below 100
fails the run.** A PostToolUse hook in `.claude/settings.json` reminds Claude to run it when
`index.html`, `lib/`, icons, the manifest or `sw.js` is edited. On failure: fix and re-run, at
most 3 rounds, then report. ⚠️ **Never raise a budget to go green** — that is the owner's call.

⚠️ **Figure assertions need reduced motion.** `animateCounters()` counts up, so a read 600ms
after load lands mid-animation (the hero measured `RM 1,859.70` en route to `1,887.00`).

### 3.13 Recurring series (Phase G)

A series is a **definition** in the `Recurring` tab (§1); its **occurrences** are ordinary
`Sheet1` rows written through the ordinary `add` action. Generation is client-side.

- **Materialization** (`materializeRecurring()`) runs from `init()` **after first paint, in `requestIdleCallback` (3s timeout, `setTimeout` fallback), never awaited** — ⚠️ the idle scheduling is load-bearing: it fetches a second sheet and can post up to `RECURRING_MAX_PER_RUN` rows sequentially, so a slow or absent `Recurring` tab can't delay load. It enumerates each active series for `activeUser` from `StartDate` to **today**, skips UIDs already in `allRows`, pushes optimistic rows, POSTs sequentially, rolls failures back per row. Toast: `Added N recurring entries`.
- **Never future-dated.** `avgDaily`, `forecast`, the pace bar and the patterns chip all divide by *elapsed* days — a pre-written future row corrupts all of them silently. "What's coming" is the **unwritten** `Next …` line (`nextOccurrence()`, analytic so it stays O(1)).
- **Idempotency via derived UIDs:** `recurringUID(seriesId, iso)` → `rc-<seriesId>-<YYYYMMDD>`, identical on every device. Client skips UIDs in `allRows`; `handleAdd` refuses duplicates server-side (§2) for writes from another device since this client's last `read`.
- ⚠️ **The skip is keyed on the cadence PERIOD, not only on the UID** (2026-09-22). A derived UID carries the *date* an occurrence was written for, so moving a series' `StartDate` re-anchors every occurrence onto a different date — a different UID — and a date-keyed skip writes a **second row into a period that is already filled**. `occurrenceSlot(seriesId, cadence, iso)` keys it by month (monthly), Mon–Sun week (weekly) or day (daily); `materializeRecurring()` builds the filled set from `allRows` via `parseRecurringUID()` and skips a proposed date whose slot is taken. ⚠️ **`occurrenceSlot`'s weekly key does NOT clip to the month** — `weekSpanFor()` does, for the Logs ledger, and a week straddling a boundary is still one week to a weekly series. Rows already written under the old anchor **stay** (series edits are forward-only); the guard only stops a new one joining them.
- **`recurrenceDates(series, todayIso)` is pure** so verification can drive it at any simulated today. Monthly **clamps to the month's last day** (31st → 30 Nov, 28/29 Feb — never skips). ⚠️ `RECURRENCE_MAX_ITER` is a runaway-loop bound, **not** the write cap: enumeration must reach today, or a daily series older than the cap would forever re-propose only its oldest occurrences. Writes cap at `RECURRING_MAX_PER_RUN` (60).
- **Backfill bound:** the create form sets the start date's `min` to today, so a *new* series can't backfill a closed month. An existing series keeps its anchor (no `min`), which is what lets a catch-up run cover days the app wasn't opened.
- **UI** — `#recurring-overlay`, opened from the masthead's right slot. A **plain centered `.modal-overlay`, deliberately not `.align-bottom`** (that variant's `transform-origin` is FAB-anchored, §3.3). **One overlay, two panes** (`#recurring-list-pane` ⇄ `#recurring-form-pane`) swapped in place — `trapModalFocus` holds exactly one trap, so stacking would clobber the return-focus chain. Escape steps back one level at a time (confirm → form → list → closed).
- List rows reuse `.export-choice`; paused series stay listed at 0.5 opacity (pausing is reversible; hiding would read as deletion). The form reuses `.type-toggle`, `.form-input`/`.form-select` and `populateCategoryOptions()` (takes a select id). Actions are a balanced 2+2: Back/Save, then edit-only Pause/Stop, with Stop escalating `.btn-danger` → `.btn-danger-solid` and naming how many written entries survive.
- **Series edits are forward-only** — changing an amount never rewrites occurrences already written; those are ordinary rows.
- `_insightRecurring()` **excludes `Source === 'recurring'`** — generated rows are stable by construction, so they'd always qualify, and reporting a user's own series back to them is noise.

### 3.14 Drill-in sheet — ONE component, two callers

`#drill-overlay` is the single sheet any figure drills into: a **Logs day column** (§3.6) or a
**Trends category** (§3.7). One interaction language — a figure always opens the same thing. DOM: `.drill-head` / `.drill-sub` / `.drill-total` / `.drill-body` / `.drill-empty`.

- **State, not DOM:** `drillState` is `{kind:'day', iso}` or `{kind:'category', cat, year, month}`. Module state, so an open sheet survives an optimistic write; `calculateAndRender()` ends with `if (drillState) renderDrillSheetBody()` — one call site, because **either view can be behind the sheet**.
- **`drillContent(state)`** resolves each kind to the same four things — title, sub, total, rows — and `renderDrillSheetBody()` renders them identically. Body always uses **`txnRowHtml()`**; an empty result reads as copy, never a dead sheet.
- **A category sheet hides the row badges** — `renderDrillSheetBody()` toggles **`.hide-cat-badge`** on `#drill-body` when `kind === 'category'`, because the sheet is already titled with the category. **The day sheet keeps its badges** (there the category is new information). Income rows badge as **`Income`**, not `Budget`.
- ⚠️ **The sheet CLOSES before `openTxnModal(uid)`** (`bindDrillRowClicks`) — `trapModalFocus` holds one trap, so stacking clobbers the return-focus chain. Closing hands focus back to the column/row, which the txn modal adopts as *its* return target. **No new edit/delete logic exists anywhere.**
- ⚠️ It is `.align-bottom` **plus `.sheet-rise`** — `.align-bottom` alone is FAB-anchored (§3.3), and this sheet is triggered mid-page. `.sheet-rise` overrides the origin to `50% 100%`.

### 3.15 The marker mark — loader and app icon

One nib, **a subject per job** — a small cast, not one logo stretched across the app:

| Where | Subject | Why that one |
|---|---|---|
| App icon (`icons/*.png`) | **Piggy bank taking a coin** | The tile has to say *money* to someone who has never opened the app. Bars do not. |
| Loader (`#main-loader .loader-mark`) | **Four bars on a baseline** | It is the app's own data grammar (§3.2, length = money), and four is what the loader always had. |
| Capture parse (`#capture-parse .capture-receipt`, §3.8) | **A receipt printing** | It names *what* is being waited on, which a generic busy mark cannot. |
| Today masthead (`#masthead-brand .masthead-pig`, §3.4) | **The icon's pig, in-app, at full detail** | The one place the tile's mark appears inside the app. Decoration, and the only decoration. |
| **Empty states** (`INK_MARKS`, `.ink-mark`) | **Seven, one per blank moment** — see the table below | Each one names *which* nothing this is. |

**The empty-state marks** are `INK_MARKS` in `index.html`, reached through `inkMark(name)`:

| Mark | State | Sienna path |
|---|---|---|
| `cloud` | Failed load (§3.5's `showLoadError()`) | the down arrow |
| `envelope` | No `?user=` link at all | the wax seal |
| `box` | Nothing logged yet — **two callers**: the first-run card and the day drill-in (§3.14) | the label |
| `bag` | No expenses this month (Trends donut, §3.7) | the handle |
| `hourglass` | Too few spending days to draw the curve (§3.7) | the sand |
| `stack` | `Nothing logged before <month>` (Logs end, §3.6) | the label |
| `cycle` | Nothing recurring yet (§3.13) | one arrowhead |

- ⚠️ **They are STILL — no animation, ever.** The loader and the receipt move because something
  is in flight; an empty state is the absence of anything happening, and a moving mark over that
  sentence reads as a spinner that will never resolve. Asserted, with a negative control.
- ⚠️ **`box` is shared by two states on purpose.** Both say "no entries" — one for a day, one for
  the whole ledger. Inventing a second subject for the same sentence is how a small cast turns
  into a clip-art set.
- ⚠️ **The `bag` was a wallet for two drafts and the wallet did not survive.** A rectangle with a
  band and a clasp dot is the `envelope`'s silhouette with the flap flattened; at 60px they were
  the same drawing. The arch handle is a shape nothing else in the set has. A bag is also the
  better noun — a wallet is about holding money, a bag about having spent it.
- ⚠️ **A drawn rectangle uses `box()`, never a four-point `stroke()`.** `stroke()` runs its points
  through chaikin twice, which rounds every corner away — the first `box` mark smoothed into a U
  and read as a cereal bowl.
- **Size is baked into each SVG's `width`/`height`, normalised on the LARGER viewBox dimension**
  by `emit.mjs`, so the wide envelope and the tall hourglass take the same room. `.ink-mark` only
  places them. **`.logs-end .ink-mark` is the one override** (46px): that mark closes a scroll
  above an 11px italic footnote, and must stay quieter than the `.logs-tail` button above it.
- **Held back with `opacity`, not a paler ink.** Each mark carries a sienna path as well as its
  ink, so a "quiet" variant would need a second token pair in both themes, kept in step with the
  accent. Opacity dims the whole drawing at once and cannot drift.
- **No literal hex anywhere in them** — they sit on both grounds, so they are drawn only in
  `--loader-ink` and `--sienna`. Asserted.

⚠️ **The icon and the loader are deliberately NOT the same drawing.** They were for one commit;
the icon's job is recognition in a grid of other apps, the loader's is continuity with the
charts underneath it, and one mark served the second better than the first. Do not "unify" them
back — that argument has been had and this table is the answer.

- ⚠️ **Every mark is a FILLED, tapered path. Nothing in it is stroked.** A felt-tip changes width
  as it moves; a `stroke` of constant width is exactly what makes a hand-drawn mark read as clip
  art. There is no `stroke`, `stroke-width` or `stroke-linecap` anywhere in the mark, and the
  browser suite fails if one appears — **on the root as well as on a child** (§3.12).
- **Nothing scales by stroke**, so the same path data serves 40px and 512px unchanged.
- **The geometry is generated, not hand-written.** A nib model (tapered + bellied + wobbled
  centreline) emits the outlines; the committed artefact is the resulting path data. Regenerating
  is a design task, not a code one — do not hand-edit the `d` attributes.
- **Ink is `--loader-ink`, not `--on-surface`** (§3.2). Each mark carries **exactly one**
  accent path; a second would make the accent decorative. The loader's bar and the empty-state
  marks use `var(--sienna)`; the **pig's accent is the coin, in `var(--coin)` gold** (below).
- ⚠️ **NOTHING carries a ground shadow any more — the icon included (2026-11-11).** The loader
  never had one (ink-coloured, it inverts into a pale puddle on dark). The icon dropped its own
  on owner report: **Android draws the launch splash from the manifest icon**, and there the
  shadow read as a black bar under the pig. Do not restore it to any mark.
- **Animation:** `.lb` groups **LIFT** in sequence (`loaderBounce`, **0.8s, `translateY(-36px)`,
  `ease-in-out`, a 200ms stagger**); `.lt` ticks pulse. Reduced motion moves the pulse to the
  whole mark and sets `.lb`/`.lt` to `animation: none` — which is also what sets the bars back
  down on the baseline.
- ⚠️ **The bars TRANSLATE; they are never scaled.** Two separate breakages, both invisible to a
  DOM assertion: `scaleY` thins the mark's own outline (the shortest bar closes into a
  blob), **and** because every bar scales by the same *factor* while their heights differ
  (110/150/190/230), the tall bar travels twice as far as the short one and the ascending
  silhouette flattens into four equal stubs halfway through each cycle. A translate moves all
  four the same distance and leaves the drawing untouched at every frame. The offset is in user
  units, so it scales with the mark. Asserted (§3.12); check the frames, not the numbers.
- ⚠️ **The stagger is a QUARTER-CYCLE (200ms at the 800ms duration), not 120ms.** It is DERIVED
  from the duration — retune one and the three `animation-delay`s move with it. At 120ms all four phases sat in the
  first third of the loop, so the bars rose together and fell together with a dead stretch
  after — the lump that reads as "not seamless". A quarter apart, one bar is always rising and
  one always falling.
- ⚠️ **The keyframes must be SYMMETRIC: `0%` and `100%` hold the same value.** A loop that grows
  and then jumps back at the wrap stutters once per cycle, and no DOM assertion can see it
  because the markup is identical either way. Asserted by reading the rule out of the
  stylesheet (§3.12).
- ⚠️ **The capture receipt has NO paper fill** — a white fill is a bright block on the dark
  theme, and a token fill would fight the sheet it sits on. It is an outline drawing, so it
  needs neither. It has no ground shadow either, for the same reason the loader has none.
- **Receipt animation:** `.cr-rule` lines scale in from the left (180ms stagger), `.cr-total`
  pops last (`crRule` / `crTotal`, 2.2s). Reduced motion sets both to `animation: none`, which
  leaves the receipt complete and still.
- **Copy is `Adding it up`** (loader) and **`Reading it`** (capture), both in the body face. ⚠️ **Not Newsreader** — the serif is the
  masthead's alone (§3.2), and the design draft that used it there was not carried over.
- **Icon framing — one `FRAME` (0.97) and one `ART_CENTRE`, both MEASURED.**
  ⚠️ **Measure the furthest INK PIXEL from the art's centre. Never the bbox corner.** Rasterise
  the art and read the alpha channel; `getBBox()` answers a different question. The pig is a
  rounded silhouette that reaches nowhere near its own corners — bbox corner **226.7** units out,
  furthest drawn pixel only **192.1**. Sizing against the corner shrank the maskable file for
  nothing *and* said nothing at all about the file that was actually being clipped.
  *(Re-derived 2026-11-11 without the shadow: ink spans y 96–406, `ART_CENTRE` is now
  `{248.5, 251.5}`, furthest pixel 179.5 → ~174 at 0.97. FRAME was kept so the pig did not grow.)*
  **0.97** put the furthest pixel at ~186 (with the shadow), inside the spec's 205-unit safe radius (a circle of
  80% diameter) with margin for launchers that crop harder than the guarantee. Verified against
  crops at 100%, 80% and 72%.
  ⚠️ **Re-derive it after any change to the drawing** — the tail alone has moved the art's
  bounds twice.
- **The coin never simplifies away.** It carries a drawn **`$`** (S plus bar, same nib) and is
  the only saturated colour — the only reason the tile reads as money rather than as an animal.
  It is `d: 2` only; at 64px the coin is ~20px and a glyph inside it is mush.
- **The coin is GOLD (`#E3A21C`), not sienna** (2026-09-05). Sienna read as a copper disc; a
  gold coin is what makes the drawing say *money* without being told. This is the one place the
  app carries a hue that is not sienna or a tint of it, and it is representational, not a UI
  accent — **sienna is still the only primary** (§3.2).
- ⚠️ **The coin's ink is `--coin-ink` and it does NOT flip with the theme.** Every other line in
  the drawing sits on the page, so it inverts to warm-white on dark. The `$` and the coin's
  outline sit on the **coin** — a saturated fill the drawing carries with it — so their ground
  never changes. Inverting them puts warm-white on gold at ~1.8:1 and blanks the one element
  that says money; dark ink on this gold is **~8.4:1 in both themes**. There is deliberately no
  dark override for `--coin`/`--coin-ink`. **The regression is invisible in the light theme**,
  so the suite asserts the resolved value and runs in both projects (§3.12).
- **The in-app pig IS the icon's drawing** — `d: 2` at **44px**, so the tail, eye, nostrils and
  the `$` all come across, over the pink wash. It is `aria-hidden`, not a button, and takes no
  tab stop; it states nothing and does nothing. Two things differ from the tile, both forced:
  - ⚠️ **No ground shadow, and this one cannot be fixed by re-tinting.** The shadow is drawn in
    the ink colour, and on dark the ink is warm-**white** — so it renders as a pale smear under
    the feet. A shadow has to be darker than its ground, and nothing is darker than `#121212`
    here. `ground: false`, permanently — and since 2026-11-11 the tile has none either, so this
    is no longer a difference from it.
  - ⚠️ **The wash stops are TOKENS (`--pig-wash-1..3`), never the icon's literal pinks.**
    Warm-white ink on pale pink has almost no contrast: on dark the outline stops doing its job
    and the pig reads as a blob. Dark swaps in a warm near-black ramp (`#3A2E28` → `#241C19`),
    so the body still separates from the surface and the ink still draws it. **The regression
    is invisible in the light theme**, which is why the suite asserts no `stop-color="#"` is
    present at all. The icon PNGs keep the literal pinks — a PNG has no tokens and always sits
    on paper, so `pig()` takes them as a `washStops` parameter.
  - **44px is the ceiling**, equal to `.month-btn`'s floor: the month button still sets the
    masthead's height, and the height and `--pill-travel` stay byte-identical on all three tabs.
- **The pink wash is a tint of the sienna, not a new hue** — a true pink
  would be the drawing's third colour. ⚠️ **One `linearGradient` in `userSpaceOnUse` spans BOTH
  the body and the snout.** Two `objectBoundingBox` gradients each restart inside their own
  shape, so the overlap shows a seam. ⚠️ The fill shapes are inset 6 units at jitter **0.02**,
  not `blob()`'s default 0.05 — at 5% the fill's own wobble pushes past the outline's inner edge
  and fringes pink outside the drawing. **The loader and the capture receipt stay two-colour** —
  the wash reaches the icon and the masthead mark only.
- ⚠️ **The body arc STOPS either side of the snout** (`GAP = 0.36` rad in `pig()`), it does not
  run behind it. Drawn as a full ring, the body's right edge cuts a chord straight across the
  snout; the snout has no fill to hide it, and giving it one would tie the drawing to a single
  background colour. The gap is where the body ellipse meets the snout circle, so the two ends
  land ON it and read as a join. **Re-derive it if either shape moves** — it is not a constant.
- ⚠️ **The legs are filled wedges, and their width is a SHAPE, not a stroke.** Two consequences:
  they take their own small-size bump (`lw`, 1.15), never the nib's 1.45 — at 1.45 the two legs
  merged into one black mass at 40px; and their tops sit at the body's **outline** (y ≈ 358 at
  those x), not inside it, because the body has no fill and a leg starting in the belly shows
  through as a black skirt.
- **The tail is a spring of TWO turns** — a prolate cycloid, which is what a coil looks like
  from the side. Three turns read as a corkscrew rather than a pig's tail; two is the ceiling.
  ⚠️ **The loops only close while `PITCH × 2π < 2 × RAD`** (3.4 and 12: 21 < 24).
  Raise the pitch and the curve silently relaxes into a wave with no error and no visual warning
  beyond "the tail looks wrong". Its first point sits inside the body so it reads as attached.
- **`icon-64.png` is the tab favicon**, drawn at `d: 1` (no tail, eye or nostrils; heavier nib).
  ⚠️ **Downscaling the 192 for a 16–32px tab renders grey mush** — the detail that reads at 192
  is exactly what cannot survive there.
- **Icons: THREE manifest entries, and the favicon is one of them** — `icon-64` is both the
  `rel="icon"` link and the manifest's 64px `any` entry, not a fourth file (§3.11). The tile
  ground is the paper `#FFFCF8`; ink is the literal `#12100E` (a PNG has no tokens).

### 3.16 Launch — saved ledger first, sheet second

`loadAndRender()` paints twice: from `readSavedLedger()` at once, then from the sheet.

- **`fetchServerRows()` is the only writer of the saved copy**, so it holds **server rows only**. ⚠️ Never save `allRows` — an optimistic row whose write failed would return on the next launch.
- ⚠️ **Read only with a token, and wiped on `unauthorized`.** A revoked link must not leave the ledger readable on the device. Keyed per user, like the token (§3.1).
- ⚠️ **The sheet's answer is MERGED (`mergeServerRows()`), never assigned** — the screen is live while the read is in flight, so the user may already have added a row.
- ⚠️ **`fetchServerRows()` returns `null` when a read that started later has already answered.** The launch read can overlap a reconcile; without the sequence check the older answer lands last and undoes the newer one. Callers must skip a `null`.
- **No repaint when nothing changed** — the rows are compared first. The saved paint prints figures whole (`_printCounters`), so counting up means a figure really moved.
- **A failed refresh over saved figures is a toast** (`…from your last visit`). The `cloud` card is only for a launch with nothing saved.
- **`materializeRecurring()` still waits for the sheet's answer.** Run against the saved copy it could propose an occurrence another device has written.
- **`lib/alfred-core.js` is the only external file that may block first paint** (asserted). The Google Fonts CSS is inlined as `@font-face` rules with the two latin files preloaded; refresh it from the css2 URL in the comment above it.
- **Chart.js loads through `ensureCharts()`** at idle after launch, or on the first Trends render. Charts are drawn only through **`whenCharts(canvasId, draw)`**. ⚠️ Its `isConnected` check is what stops a late draw painting a month Trends has left. A failed download clears the memo and `renderedKey.trends`, so the next visit retries.
- **Simulated phone (4× CPU, 4G, 2.5s sheet reply):** right figure on a repeat launch went 4.1s → 0.5s. The first launch on a device still waits for the sheet. What is left is the page download; `sw.js` still caches nothing (§3.11).

---

## 4. Status

**Everything in §3 is DONE, LIVE and verified.** §3 is the current state; §6 holds the decisions
each change locked. To ask "is X done?", read §3 — if it's described there as current behaviour,
it shipped.

**Before committing, run `./test/run.sh`** (§3.12). CI runs both suites on every push and PR:
`tests.yml` (zero-install, pure logic) and `browser-tests.yml` (`npm ci` + Chromium).

**The only live items are owner steps, Apps Script side:**

- ⚠️ **PRIVATE LEDGER — owner steps, in order (2026-10-31).** (1) Paste `apps-script/Code.gs` into the editor and **Deploy → Manage deployments → Edit → new version**. (2) In the editor, run **`issueUserLinks`** and copy each link from the log. (3) Open your link once on each device (Chrome on Android, so the installed app shares the storage). (4) Sheet → Share → General access → **Restricted**. No reinstall: the app URL is unchanged. Steps 1 and the page merge should land close together — the old page cannot talk to the new script and vice versa.
- **Phase F** — delete the `sendDailyDigestPush` time-driven trigger, and drop the `FIREBASE_SA_JSON` / `FCM_PROJECT_ID` Script Properties. Harmless if left, but the trigger fails silently in the execution log nightly.
- ⚠️ **REDEPLOY REQUIRED (2026-08-31, model upgrade).** `OPENAI_MODEL` is now `gpt-5.6-luna` with the request-shape changes in §2. **Until the owner redeploys, the live script is still calling `gpt-4o-mini` and nothing changes** — the two halves are inseparable, so a redeploy carrying the new model without the new parameters would 400 every `parse` (capture dies, falling back to manual entry) and every `insights` (silent, deterministic text ships). Verify after redeploying by capturing one text expense and one receipt photo.
- ⚠️ **REDEPLOY REQUIRED (2026-08-31).** `INSIGHTS_PROMPT` was widened to 3–4 sentences / ~60 words with a "keep every observation" rule, so the LLM phrasing layer stops compressing four chart observations back into two. **This ends the front-end-only run that held from 2026-08-08.** Until the owner redeploys, the deterministic narrative (which is already correct and covers all four charts) is what ships — the live one will read short. **Deploy → Manage deployments → Edit → new version. NEVER a new deployment** — that issues a different URL and `APPS_SCRIPT_URL` would silently fall through to the deterministic path forever.

- ⚠️ **REDEPLOY REQUIRED (2026-12-12, constant-time token check).** `authUser()` now compares tokens with `sameString()` (§2). Until the owner redeploys, the live script still uses `===` — nothing breaks either way, it is hardening only. Same **Edit → new version** path; verify by opening the app once.
- ⚠️ **REDEPLOY REQUIRED (2026-09-22, receipt totals).** `RECEIPT_PROMPT` is new and is appended in `handleParse`'s image branch (§2). **Until the owner redeploys, receipt photos still come back split by line item** — the client's `Combine into one entry` (§3.8) is the workaround in the meantime, and stays useful afterwards. Safe to ship alongside the two redeploys above; it is a prompt string, not a request-shape change. Verify after redeploying by photographing one multi-item receipt: it should confirm as a single entry at the grand total.

**Pending work:** the candidate features and open questions in §6.

---

## 5. Cost & Sustainability

**~$0/month.** GitHub Pages and Apps Script are free. The only metered cost is OpenAI
(`gpt-5.6-luna`, $0.20/M in · $1.20/M out): ~$0.0004 per text parse, ~$0.004–0.008 per photo, a
few hundred tokens per insights phrasing (cached client-side per month+data). Roughly **2× the
gpt-4o-mini figures** it replaces ($0.15/$0.60), which lands a realistic total **under $1/mo**
against a $5 budget. ⚠️ That multiple holds **only while `reasoning_effort` stays `'none'`** (§2)
— billed reasoning tokens are output tokens. Guards: `ALLOWED_USERS` on `parse`, input size caps, insight cache. Apps
Script free quotas (20k UrlFetch/day, 90 min trigger runtime/day) are orders of magnitude above
usage.

---

## 6. Roadmap

*This section IS the roadmap — separate roadmap files were folded in and deleted 2026-07-19.
Execute **one phase per session, in order.***

### Standing rules for every phase

- Verify with the render loop (§3.12) before committing; run `./test/run.sh`.
- Update this file in the same PR as the change it documents — **rule and consequence, not story.** Reasoning goes in the `alfred-history` skill.
- Respect the design language: M3 Expressive, sienna accent, semantic red = expenses/overspend only, ledger voice.
- Known traps: GViz dates month-0-indexed; Chart plugins gated by `canvas.id`; horizontal transforms need the `overflow-x: clip` ancestor; the strict `activeUser` filter is deliberate; animations suppressed under `.settled`/reduced-motion; Apps Script redeploys via Manage deployments → **Edit**.

**Shipped-phase records below are their binding decisions only.** Rationale, spec deltas and
verification narrative live in the `alfred-history` skill.

### Phase F — Push digest retirement ✅ (2026-07-19)

Owner checklist: ✅ redeployed · ⬜ delete the `sendDailyDigestPush` trigger · ⬜ drop
`FIREBASE_SA_JSON` + `FCM_PROJECT_ID` · ✅ Firebase project deleted (the inert `PushSubs` tab can
also go).

### Phase G — Recurring expenses ✅ (2026-08-02)

Owner checklist complete — redeployed; the `Recurring` tab is created on first save, no manual setup.

### Logs day columns + day drill-in ✅ (2026-08-08)

1. **Weeks clip to the month they render under** — a boundary week appears once under each month, and a short week (<7 columns) is correct.
2. **Logs has no accordion.** The week header is informational only.
3. **The week-level transaction list is gone**, deliberately. A week-scoped sheet off the week total is a *possible* future — explicitly out of scope, not forgotten.

### Trends category drill-down ✅ (2026-08-09)

1. **One sheet, not a second pattern.** Any future drill-in generalizes `drillContent()`; it does not build a third sheet.
2. **The list row is the primary tap target, the arc is secondary.** Arc taps must keep working.
3. **Scope is the month chip**, matching the ring. No all-time toggle.
4. **The ring's paint is untouched** (verified pixel-identical).

### Logs month scope — option C ✅ (2026-08-09) · ⛔ **SUPERSEDED 2026-09-22**

Decisions 1 and 2 are **reversed** by "Logs filters to one month" below — Logs is a filter now.
Decisions 3, 4 and 5 still hold. Kept so the reversal is legible, not as current behaviour.

1. ⛔ ~~**Not a filter.** Older months are appended, never swapped in; once loaded, a month stays loaded for the session.~~
2. ⛔ ~~**Default scope is one month**, and **loaded months survive re-renders**. Only a reload resets it.~~
3. **The tail is a plain statement, not a call to action.**
4. **Export scope is the chip's month.**
5. **Weeks still clip to their month.**

### Header removal — month becomes the masthead ✅ (2026-08-11)

Supersedes roadmap v3 Phase B's header chip, but **not** its "exactly one contextual month
selector" decision — that said one selector, not one selector *in a header*.

1. **There is no app header, and Today has no top chrome.** Not collapsed, not slimmed.
2. **The masthead lives outside `.container`**, and nothing up there becomes `position: fixed`.
3. **The caret stays.** A 31px serif title has no affordance of its own.
4. **The picker is the ledger-list form**, amounts in neutral ink.

### Lift-off pill ✅ (2026-08-11, second pass)

Supersedes the previous condense mechanism and its chevrons. **Roadmap v3 decision 7 ("Archive
card stays") is deliberately REVERSED for the shelf** — the picker supersedes it. ⚠️ **The
closed-month archive CARD stays**, as does the Logs `.logs-tail`.

1. **The masthead names the period; it never measures it.** No figure in the masthead or the pill.
2. **Exactly two doors onto a month** — the picker and the pill's swipe — stepping through the same list. The caret is **load-bearing**: it's the only thing saying the month can be changed.
3. **Today reads the date and is inert.** The unit is the tell.
4. **The pill is never the sole route to anything** — the only reason 38px is acceptable.
5. **On Logs the readout follows; it never drives.** No re-render from a scroll handler.

### FAB long-press — REMOVED ✅ (2026-08-13, third pass)

1. **The FAB is a tap. It has no gesture handling.** A future gesture there is a new design pass *with a hardware verification plan*, not a revival.
2. **The camera lives in the capture sheet.**
3. **`repaintNavCluster()` stays** — it fixes a different bug, is confirmed working on the device, and looks like dead code precisely because no local test can reproduce it.
4. **`materializeRecurring()` stays in `requestIdleCallback`** — keeping the main thread free after first paint stands on its own.

### Pure core + committed tests ✅ (2026-08-15)

The first tests committed to this repo, prompted by an audit finding excellent *verification* and
zero *regression testing*.

1. **`parseRowDate()` is the only way to parse a row's date.** Not `new Date(iso)`, not `new Date(iso + 'T00:00:00')` — one greppable idiom. There are **zero** `T00:00:00` literals in `index.html`; keep it that way.
2. **The pure core is a separate file, and pure means pure.** No DOM, no fetch, no clock; "today" is passed in.
3. **The committed suite does not replace the render loop.** A floor, not a ceiling.
4. **Every renderer that interpolates sheet text into `innerHTML` escapes it.** (The drill sheet's title and sub use `textContent` and are fine.)
5. **`csvEscape()` guards formulas but exempts plain numbers** — a negative amount must stay numeric or the export stops summing.

**Still not done** (audit tiers 3–4): porting the Apps Script validation tests from the retired
bot's repo — `validateTransactions()` remains untested.

### Logs actions move into the masthead ✅ (2026-08-19)

**Does not reopen "the masthead never measures the period"** — that rule is about *figures*.

1. **The Logs toolbar is not coming back.** A third Logs-level control goes in the slot or finds another home.
2. **The slot is Logs-only, hidden with `hidden`** — not opacity, not visibility; tab order is the reason.
3. **The pill's resting `pointer-events` is `none`.** `mh-pill-hit` turns it *on*. The gate must fail closed (§3.4, §8).
4. **The masthead's height, the title's position and `--pill-travel` are unchanged** — anything added to the slot must hold that (`align-self: center`, no taller than 44px).

### Committed browser smoke suite ✅ (2026-08-20)

1. **The render loop still exists and is still written per change.** This is a floor under it.
2. **`openApp()` is the one place harness plumbing lives.** A new check adds an assertion, not a new mock/routing/date-pinning setup.
3. **`page.emulateMedia()` before `goto()`, not the `reducedMotion` context option** (§3.12, §8).
4. **`@playwright/test` is pinned exact** — a range would let CI fetch a different browser than the one verified against.

### Median daily · calibrated forecast · distribution curve ✅ (2026-08-31)

Source: `docs/SPEC_MEDIAN_FORECAST_20260831.md` (committed with this change). **D1–D9 are LOCKED**; the calculation reference is
§3.5a, which is the canonical definition of "Median Daily" and "Forecast".

| # | Locked decision |
|---|---|
| D1 | The metric is a **median**, not a mean — resistant to the high-value tail |
| D2 | **Zero-spend days are excluded** from it; it means "a typical spending day" |
| D3 | The median is taken over days **at or below P90 only** — or big days are counted twice |
| D4 | The big-day threshold is **P90, self-adjusting** — no user-set threshold to maintain |
| D5 | The buffer derives from the **trailing 3 complete months** |
| D6 | The forecast is **one number**; the buffer is never surfaced or labelled |
| D7 | Days 1–7 fall back to the **mean**, labelled `Average Daily` |
| D8 | The forecast applies a **spend-day rate**, never a raw remaining-day count |
| D9 | The Trends chart is a **smoothed distribution curve**, never a histogram of bars |

1. **One forecast, two consumers.** The detail tile and the pace bar's overspend flip read the same `todayForecast()`. A third consumer calls it too — it does not recompute.
2. **The overspend strip fires less often now, and that is the correction.** Do not retune it.
3. **Trends' closed-month `an-avg`/`an-fc` tiles stay a mean** — they state a closed month's actuals, where there is no forecast to calibrate.
4. **The Spending-patterns chip stays a mean**, and its to-the-cent parity with Today is formally retired (§3.7).
5. **The distribution card is a distribution view (Y = day count)** and is a stated exception to *bars = money* — resolved by **not using bars**, not by excusing one.

**Follow-up pass, same day** — the Trends tab must explain itself to someone who does not read
statistics, and Today must stop hiding its own figures:

6. **The detail figures are always open.** No disclosure on the Expenses tile, and the tile is not a button.
7. **The Today glance line is gone**, and with it the last of the Phase F digest math (§0).
8. **The card marks MEDIAN vs MEAN, not median vs P90** — superseding the source spec's §6. D3/D4 are untouched; P90 is still the forecast's threshold, just never drawn or named. *(Corrected the same day: the first attempt renamed the lines to "Typical day"/"Average" to keep statistics vocabulary off the card entirely. **Name the lines properly and explain them underneath** — a euphemism teaches the reader nothing, and the sentence has room to teach two words. `P90` stays off.)*
9. **The card's average is `spendDayMean`** (÷ spending days), not `meanDaily` (÷ calendar days). Two different figures; the copy says which.
10. **The insight strip covers one chart per line, in chart order** — coverage, not top-3 ranking. Novelty rotation is narrowed to tie-breaking only, deliberately.

### Marker loader + app icon ✅ (2026-09-04)

Replaces the four CSS bouncing bars and the sienna "A" tile. Direction picked from a
three-way exploration (marker bars / piggy bank / receipt slip); the two unchosen ones are
recorded here so they are not re-proposed as new.

1. **Filled tapered paths, never strokes.** This is the whole style, and it is asserted (§3.12).
2. **One accent element per mark**, never two. *(Sienna for every mark except the pig, whose accent coin went gold 2026-09-05 — §3.15.)*
3. **The loader carries no ground shadow** — the shadow inverts on dark. *(The icon lost its own
   on 2026-11-11: it showed as a black bar on the Android launch splash.)*
4. **`--loader-ink` is its own light/dark pair**, not `--on-surface`.
5. ~~Maskable icons are a separate file~~ — **REVERSED on device evidence (2026-09-04, sixth
   pass).** A launcher masks a `purpose: "any"` icon too, so a full-bleed framing does not
   survive a home screen. One file, one scale, `purpose: "any maskable"` (§3.11).
6. **The serif did not come with the mark.** Newsreader stays the masthead's alone.
7. **The path data is generated by a nib model and committed as data** — regenerate, never
   hand-edit.
8. **The icon is the pig, and the loader stays the bars** (2026-09-04, third pass). Three
   subjects, one per job — see the table in §3.15. The two scales (`any` 1.22, `maskable` 0.86)
   are derived from the pig's own bounds and are not reusable constants.
9. **`icon-64.png` exists because the tab favicon is 16–32px**, where the 192 downscales into
   mush.
9a. **The pig's anatomy is fixed by rules, not by taste** (2026-09-04, fourth and fifth passes):
   the body arc stops either side of the snout rather than cutting through it; the legs are
   filled wedges starting at the outline; the tail is a **spring** whose loops close only while
   `PITCH × 2π < 2 × RAD`; the coin carries a drawn `$` in ink; and a **pink wash** — one
   `userSpaceOnUse` gradient across body and snout — fills the body. All in §3.15, because each
   one looks arbitrary until it is broken.
9b. **`FRAME` and `ART_CENTRE` are measured every time the drawing changes** — and measured
   from the **furthest ink pixel**, not from `getBBox()`. The bbox corner overstated this
   drawing's reach by 18% (226.7 vs 192.1), which made every maskable scale derived from it
   both too small and, worse, irrelevant to the file that was actually clipping.
9c. **The device is the only authority on icon framing.** Four rounds of arithmetic produced a
   correctly-sized maskable file sitting unused beside a clipped `any` file. No local check
   would have caught it: the maths was right about the wrong file.
10. **The capture sheet's parse wait got the receipt** (2026-09-04, same day). A different
   subject from the loader's bars, deliberately: it names what is being waited on. It
   **replaces** the send-arrow spinner rather than joining it, and reduced motion swaps them
   back the other way — one indicator either way.

### Loader bounce restored ✅ (2026-09-04, eighth pass)

1. **Four bars, not three.** The CSS loader had four; the redraw quietly dropped one.
2. **The keyframes are symmetric** (`0%`/`100%` equal) on the original 1s / 120ms / `ease-in-out`
   rhythm. An asymmetric loop stutters once per cycle and nothing but the eye reports it.
3. **The squash floor is 0.5 and the shortest bar is 110 tall** — a drawn outline cannot squash
   like a filled rect. *(Superseded the same day, ninth pass: **the bars are not squashed at
   all.** See below.)*

### Loader bounce — lift, not squash ✅ (2026-09-04, ninth pass)

1. **The bounce is a `translateY`, never a `scaleY`.** A shared scale factor over four different
   bar heights flattens the ascending silhouette mid-cycle, on top of thinning the drawn
   outline. Both are why the motion read as "loafing" rather than bouncing.
2. **The stagger is a quarter-cycle.** Evenly spread phases, no clump and no dead
   stretch. This supersedes the "original 1s / 120ms rhythm" decision above.
3. **The keyframe check now also asserts the transform is a translate**, with a negative control
   proved against the old `scaleY` rule.

### Loader retune — thinner, smaller, higher, faster ✅ (2026-09-05)

Four numbers moved, on the user's read of the shipped motion. Nothing structural changed:
the bars still lift, the phases are still a quarter-cycle apart, the keyframes are still
symmetric.

1. **The nib is 10.5, down from 13, and every other width in the mark derives from it** —
   baseline, ticks and dots included. A thinner bar beside an unchanged baseline reads as two
   different pens.
2. ⚠️ **The sienna fill's inset is DERIVED from the nib, not a constant.** `box()` centres its
   stroke, so the outline's inner edge sits at `nib/2`; the old fixed inset cleared a 13-unit
   nib and would have left a bare sliver of background at 10.5.
3. **The mark renders at 110px, down from 132.** The viewBox is unchanged — the art keeps its
   coordinates and the svg box scales it, which is also why the lift needs no rescaling.
4. **The lift is 36 units, up from 26**, and the cycle is **800ms, down from 1s** (a fifth
   faster) with the stagger following it to **200ms**. Verified on a filmstrip, not on the
   numbers: the tallest bar peaks 33 units clear of the viewBox top, so nothing clips.

### The coin goes gold ✅ (2026-09-05)

The piggy bank's coin was sienna, which read as a copper disc. Gold (`#E3A21C`) is what makes
the drawing say *money* without being told. Both homes: the icon PNGs and the Today masthead.

1. **The coin is the drawing's one hue that is not sienna or a tint of it** — and it is
   representational, not a UI accent. **Sienna is still the only primary** (§3.2); nothing about
   buttons or charts changes.
2. ⚠️ **The coin's ink stopped flipping with the theme, and had to.** `--coin-ink` draws the `$`
   and the coin's outline ON the gold, so its ground never changes; the page's ink inverts to
   warm-white on dark, which on gold is ~1.8:1. Fixed dark ink is ~8.4:1 in both themes.
3. **`--coin` and `--coin-ink` have no dark override, deliberately** — the mirror of "a token
   that reads on two grounds needs two values" (§8).
4. **The gold was picked by rendering five candidates at both sizes on both grounds**, not from
   a contrast table: the 44px masthead size is what ruled out the paler and the browner ones.
5. **Nothing geometric changed, so `FRAME`/`ART_CENTRE` were not re-derived.** That rule is
   about the drawing's bounds; a colour cannot move them.

### Brand mark in the Today masthead ✅ (2026-09-04, seventh pass)

1. **The right slot now holds two mutually exclusive things** — Logs actions, Today brand mark.
   Trends leaves it empty. A third thing needs a reason, not just space.
2. **The mark is decoration, and says so.** Not a button, `aria-hidden`, no tab stop. The
   governing principle (the masthead never *measures* the period) is intact; "tools, not
   figures" no longer describes the slot on its own, and the file says that rather than
   pretending otherwise.
3. **The in-app pig drops the ground shadow and the pink wash** — both are icon-only, and the
   in-app marks are two inks that flip with the theme.
4. **44px, equal to the 44px floor.** The masthead's height and `--pill-travel` are unchanged on
   all three tabs, asserted with a 60px negative control.
5. **The mark is the icon's full drawing** (2026-09-04, tenth pass) — the stripped `d: 1`
   variant was not what was wanted. It keeps the wash but as **themed tokens**, and still drops
   the ground shadow, which cannot survive a dark ground at any tint.

### Empty-state marks ✅ (2026-09-05)

Seven more subjects from the same nib, for the app's blank moments (§3.15). Direction came from
a doodle-icon reference sheet; roughly a third of it was celebration art (trophies, medals,
flags, confetti hands) and none of that was drawn — it is barred by the ledger voice and by the
out-of-scope list, and that is not reopened by having a house illustration style.

1. **Empty states are where art earns its place.** Not beside figures, not on repeating rows
   (a week row, a pace bar), and not in the masthead — those are dense or ruled already. A
   place that was one line of grey text is a hole; a place next to a number is not.
2. **The marks never animate.** Movement means something is in flight. Asserted with a negative
   control, because a `.ink-mark { animation: … }` rule is invisible to every DOM assertion.
3. **One sienna path per mark, and it carries the meaning** — the arrow, the seal, the sand.
   A second would make the accent decorative; a tint would make it noise.
4. **`box` serves two states**, and that is the rule rather than the exception: one subject per
   *sentence*, not per call site.
5. **Two roadmap items closed as a side effect** (items 10 and 11 below): the failed load became
   a card with a way out, and the first-run state split on `activeUser`. Both were flagged as
   wrong before this pass and were cheap to fix while the markup was already open.
6. **The app now contains no emoji at all.** The ⚠️ in the failed-load state was the last one.
7. **`init()` split into `init()` + `loadAndRender()`** so a retry re-runs the load without
   re-wiring the pill's gestures. A second `wirePillGestures()` binds duplicate listeners.

### Recurring occurrences dedupe by period ✅ (2026-09-22)

A monthly income series whose `StartDate` was moved from the 22nd back to the 1st wrote a
**second** occurrence for the same September, and the Today tile correctly added both — income
read RM 2,400 where the two intended rows totalled RM 2,100. Not a maths bug; a duplicate row.

1. **A series fills one slot per cadence period.** `occurrenceSlot()` keys the materialization
   skip by month / Mon–Sun week / day, so it survives an anchor move; the derived UID alone
   cannot, because it names a date.
2. **Occurrences already written are left alone.** Series edits stay forward-only — the guard
   stops a duplicate being *created*, it never removes one. A duplicate from before this change
   is deleted by hand, like any other row.
3. **The weekly key does not clip to the month.** `weekSpanFor()` clips because the Logs ledger
   renders under month headers; a weekly series has no such boundary.
4. **The server guard is unchanged.** `handleAdd`'s UID refusal covers two devices computing the
   same UID, which is a different question from one device re-anchoring a series.

### Install as an app, not a shortcut ✅ (2026-09-06)

The home-screen icon carried the installing browser's badge in its corner. Cause: the install was
a **bookmark shortcut**, not a PWA install — the page met every manifest criterion and none of the
service-worker one.

1. **`sw.js` exists for installability, and caches nothing.** Its fetch handler is a pass-through
   and stays one; a cache without a version and an activate-time cleanup pins users to the
   `index.html` they installed on (§3.11).
2. **Offline stays out of scope.** The ledger is a Google Sheet; an offline shell would render an
   error state, so there is nothing to cache that is worth the staleness risk.
3. **The badge is a browser question first.** On Android only Chrome reliably mints the WebAPK
   that makes the icon badge-free. The worker removes the app's half; installing from Chrome
   removes the launcher's half. Reversing decision 5 of Phase F ("no service worker") on this
   evidence only — **no push, no Firebase, nothing of that stack returns.**
4. **`manifest.json` declares `"id": "./"`** — it already resolved to `start_url`, and stating it
   means a later `start_url` change cannot re-identify the app and orphan existing installs.

### Design fix spec ✅ (2026-08-10, second pass)

1. **`body` never pins the `wght` axis** (§3.2).
2. **Light and dark semantic tokens are separate values.**
3. **Good news is stated, not coloured**, and **sienna is the only primary.**
4. **The donut is untouched** — asserted pixel-identical against `e08da4f`.

### Logs filters to one month ✅ (2026-09-22)

Reverses decisions 1 and 2 of "Logs month scope — option C" (2026-08-09) on owner report: months
already visited stayed on the page, so returning to one showed it stacked under everything since,
and the picker could never answer "show me just this month".

1. **Logs draws ONE month — the one the selector is on.** Nothing accumulates. The picker, the
   pill's swipe and the tail all set that month and the ledger is rebuilt for it.
2. **The tail steps the selector back one month**, to the next month **holding data**. Same list
   the picker offers and the swipe steps through, so the three doors still cannot disagree.
3. **The pill is a selector on Logs, not a readout.** The scroll spy, its two paired constants
   and the suppression window are deleted — one month on the page has no position to read.
   Consequence: a one-month ledger is usually too short to scroll, so the lift-off rarely engages
   on Logs. Acceptable only because the pill is never the sole route to anything (§3.4).
4. **`renderedKey` for Logs keys on `viewMonth`**, not `activeMonth` — or a tab switch repaints
   the month the user left.
5. **A month with no rows is a sentence, not a blank ledger** — `Nothing logged in September.`
   with the `box` mark. Reached only from the current month before its first entry.
6. **The regression floor is four browser checks**, three of which were proved to fail against
   the pre-change `index.html`.

### Capture parse retries a transport miss ✅ (2026-09-22)

The reported `Could not read that: Unexpected token 'P', "Project Al"... is not valid JSON` was
`doGet()`'s health line answering a POST — **the model, the prompt and the gpt-5.6 parameters were
never involved**. Reverting the model would not have touched it.

1. **A non-JSON body or a non-ok status is a TRANSPORT miss and retries once.** A backend
   `{error:…}` is a real answer and never retries; an abort never retries either.
2. **The client parses the body itself.** `res.json()`'s failure message was being shown to the
   user as copy; `captureErrorNote()` is now the only place the note is worded.
3. **One retry, not a loop.** The lost echo may mean `doPost` already ran, so a retry can
   double-bill one capture.
4. **Latency is a separate question from this error** and is still open — a temporary probe now measures it (§6 item 13). It is scaffolding in both `index.html` and `apps-script/Code.gs`, marked TEMPORARY, and comes out with the decision.

### Receipt photos log the total, not the line items ✅ (2026-09-22)

A photographed receipt came back split by item more often than not. Cause: the base
`EXTRACT_PROMPT`'s "several distinct purchases → one element each" rule, applied to a list of
line items. **Nothing about the model, the vision path or the parse transport was involved.**

1. **A receipt is one purchase, and the rule is PHOTO-ONLY.** `RECEIPT_PROMPT` is a separate
   string appended in the image branch. Folding it into `EXTRACT_PROMPT` would break the text
   path's multi-entry behaviour, which is correct and wanted.
2. **The amount is the grand total** — after tax, service charge, rounding and discount. Item
   prices, subtotals, cash tendered and change are ignored.
3. **Several elements need a reason**: several separate receipts in one photo, or a caption
   asking for a split. The caption stays the override, so nothing is lost.
4. **The client keeps an escape hatch, and keeps it after the redeploy.** `Combine into one
   entry` is offered on a photo only, for 2+ same-type rows, and hands off to the confirm modal
   rather than merging in place — the review row edits amounts alone.
5. **The combined category comes from the largest row.** First-row category is the obvious
   implementation and the wrong one; it was the first negative control.
6. **Four browser checks, three proved to fail** against a deliberately broken build.

### Capture row: camera and clip swap places ✅ (2026-09-22)

Owner request. Camera moves to the left of the input, clip to the right; send is unmoved.

1. **Order is markup only, and is now pinned by a check.** Nothing in the CSS or JS keys on
   position, which is exactly why a swap is invisible to every other assertion.
2. **Each icon keeps its own file input.** Asserted by reading the opened chooser's element —
   the only way to see which input actually fired.

### Capture sheet survives the soft keyboard ✅ (2026-09-22)

With the keyboard up, the send arrow took two taps: the first only dismissed it. **Two independent
causes, each with its own fix** — either one alone leaves the bug reachable.

1. **The keyboard must shrink the LAYOUT viewport.** `interactive-widget=resizes-content` on the
   viewport meta. Chrome's default (`resizes-visual`) shrinks only the visual viewport, so a
   `fixed; inset: 0` overlay keeps full height and its bottom sits behind the keyboard.
2. ⚠️ **`interactive-widget` is not `viewport-fit`.** `env(safe-area-inset-*)` stays inert and no
   §3.3 geometry moves. Asserted explicitly, because the two live in the same tag.
3. **A tap in the capture row never blurs the input.** `preventDefault()` on `pointerdown` for every
   `#capture-card` button; `click` still fires, so the inline `onclick`s are untouched.
4. **This is a mechanism fix, not a timing one** — nothing is being raced, so it does not reopen the
   FAB long-press question (§6). What the suite proves is the mechanism; the device outcome follows.
5. **Two of the four checks were vacuous when first written** and were fixed or labelled rather than
   kept as false floors (§3.12, §8).

### The ledger is private ✅ (2026-10-31)

Owner concern on privacy. The public repo held the Sheet ID (link-shared, so readable) and the
write key, so any reader could read, edit and delete every row.

1. **The Sheet is Restricted; Apps Script is the only reader.** No GViz, no sheet ID in the page.
2. **A per-user token, not a shared key.** It lives in the person's link and device, never in
   source. The server, not the client, decides whose rows a request may see or change.
3. **The token is stripped from the address bar** so screenshots and shared tabs never carry it.
4. **Old commits still hold the ID and `8891`.** That is harmless only while step 1 holds —
   history is not rewritten.

### Recorded but undecided — do NOT implement

Each needs a decision before it is a task.

1. ✅ *(Resolved 2026-10-31.)* **The hero mini-chart is deleted.** A burn-down was the other option and was rejected: the budget-pace card directly below already plots spend against time.
2. **Logs: shape or list.** If the drill-in goes unfound, auto-expanding the current week is the next smallest step.
3. **Future-dated entries.** Income dated ahead counts toward a week's entry total but appears in no chart or spend figure. Decide: exclude from the month, surface a "scheduled" strip, or reject at capture.
4. **Category taxonomy.** `Shopping & Groceries` merges two behaviours; `Subscriptions` overlaps `Bills & Utilities`. Splitting is cheap now, expensive after a year of history.
5. **Today's name versus its content** — the tab leads with a month figure while the day line is the smallest thing on it.
6. **Multi-user.** Reviewed as a single user throughout.
7. **The category palette** — seven saturated hues, identical hex in both themes, no dark-mode chroma adjustment, sienna doing double duty.
8. **Drill sheet sort order** — rows sort by amount while displaying dates, and nothing says so.
9. **Desktop.** At 1280 the app is a centred phone column with very wide, short cards.
10. ✅ *(Resolved 2026-09-05.)* **First run** now splits on `activeUser`: no link reads *"No personal link"*, a valid link with zero rows reads *"Nothing logged yet"* and points at the FAB.
11. ◐ *(Half-resolved 2026-09-05.)* **Failed load** is now a card with the cloud mark, neutral ink and a **Try again** button, and the ⚠️ is gone. **Still open: the FAB stays live over the failed state**, so `+` opens a capture sheet whose save will also fail. Decide whether a failed load should suppress the FAB, or whether the write path's own toast is enough.
12. **Date input locale** — the manual modal's `type="date"` rendered `MM/DD/YYYY` in Chromium; that follows browser locale, so verify on a real phone.
13. ◐ **Capture latency on `gpt-5.6-luna` — MEASURING (2026-09-22).** A temporary probe is in place: `index.html` records the last 20 parse round trips in `localStorage('alfred_parse_timings')`, `parseTimings()` prints them with the median, and `?debug=1` toasts each one (a phone has no console). `handleParse` returns `ms`, the OpenAI call's own share — **that half needs a redeploy**, and the client tolerates its absence, so `totalMs` alone is still useful today. ⚠️ **Both halves are scaffolding and come out once this is decided**; they are marked TEMPORARY in both files.
    **The decision.** Text parses feel slower than on `gpt-4o-mini`, and a reasoning model carries overhead even at `reasoning_effort: 'none'` (§2). Reverting is a one-line `OPENAI_MODEL` change **plus a redeploy**, and would also halve the metered cost (§5) — but `INSIGHTS_PROMPT`'s 3–4 sentence widening was written for the newer model. ⚠️ **Decide on measured latency, not on the JSON error of 2026-09-22** — that one was transport, not the model.

*(Resolved: "three doors onto the same month change" — the chevrons and archive shelf are deleted;
the picker and the pill's swipe remain and now agree about what a month is.)*

### Candidate features — not yet phased

- **Trips — temporary named budgets.** A named mini-budget with its own set amount, tracking trip spend separately from the month's math. Leaning toward its **own page with its own FAB**. This is a **stored budget number scoped to a trip** — the first place the data model grows past "budget = the month's logged income" (§0). Needs a design pass on where trip rows live (tag/flag vs. a separate tab).
- **FAB long-press accelerator.** ⛔ **TRIED AND REMOVED** — a closed question unless someone brings a way to verify a hold on hardware.

**Parked:** nothing. **Dropped (2026-07-19):** capture-bar correction handling; capture-parse
validation suite.

### Explicitly out of scope (do not build unless asked)

- Streak counters, badges, confetti, celebratory motion beyond existing pop-ins
- Milestone marks on the hero; personal-records insight templates
- Search or filters on Logs
- Restoring the Logs accordion or any week-level transaction list (§3.6)
- Re-appending months in the Logs ledger, or bringing back the scroll-position readout, `LOGS_PARK`/`SPY_LINE` or `loadOlderMonths()` — Logs draws one month (§3.6)
- Re-pinning the `wght` axis on `body`; reinstating the white heatmap ink, the green good-news states, or `Budget` as a transaction-type label (§3.2, §3.5)
- Restoring the app header, or moving any *figure* into the masthead or the pill (§3.3, §3.4). **Today DOES have a masthead** — it states the date and is inert
- Reinstating the masthead chevrons, any month stepper, the Trends archive shelf, or the binary `.condensed` condense-on-scroll (§3.4, §3.7)
- Reinstating the Logs toolbar row, or putting a *figure* in the masthead's right slot (§3.4, §3.6) — the Today brand mark is not a figure and does not reopen this
- Giving the icon, the in-app pig or any mark a ground shadow, hard-coding its wash stops as literal pinks, or making it a button (§3.15)
- Adding a dark override for `--coin` or `--coin-ink`, or drawing the coin's `$` in `--loader-ink` — the coin's ground travels with it, so its ink is fixed (§3.15)
- Setting `.pill { pointer-events: auto }` — the resting value must stay `none` (§3.4, §8)
- Adding `viewport-fit=cover` casually — every `env(safe-area-inset-*)` is currently inert, so turning it on shifts the FAB cluster's geometry and both top offsets at once (§3.3)
- Spreading `--font-display` beyond the masthead month (§3.2)
- Any change to the category donut's chart config (§3.7)
- Recalibrating the overspend threshold to restore the old trigger rate, or blending the median and the big-day buffer back into one average (§3.5a)
- Surfacing the buffer as its own figure — the forecast is one number (D6)
- Drawing the distribution curve with `stroke-dasharray`, or turning it into bars (§3.7)
- Putting "P90" or "percentile" back on the distribution card or in its insight line — `Median` and `Mean` are the labels and are correct (§3.7)
- Putting figures back into `DIST_NOTE`, or making it data-driven again (§3.7)
- Restoring the Today glance line, the Expenses-tile disclosure, or `todayDetailOpen` (§3.5)
- Making Today scroll again by adding blocks to it, or locking it with `overflow: hidden` (§3.5)
- Putting a chart back in the Today hero, bars or burn-down (§3.5) — the pace card is the hero's chart
- Letting the insight strip's novelty rotation drop a chart's line again — it orders, it does not filter (§3.7)
- Reinstating the FAB long-press → camera accelerator, or any press-and-hold on the FAB, without a hardware verification plan (§3.3, §3.8)
- Deleting `repaintNavCluster()` as dead code — a Chromium/Android workaround, unreproducible locally (§3.3)
- `defer` on the `lib/alfred-core.js` tag — the inline script calls into it at module scope
- Putting Chart.js or a font stylesheet back in `<head>`, or calling `Chart` at module scope (§3.16)
- Saving `allRows` to the device, or painting saved rows without a token (§3.16)
- Parsing a row's date with `new Date(row.Date)` or `new Date(row.Date + 'T00:00:00')` (§1, §3.12)
- Interpolating sheet text into `innerHTML` without `escapeHtml()` (§3.6)
- Stroking any part of the marker mark, hand-editing its path data, or adding the ground shadow back to the loader or the capture receipt (§3.15)
- Animating an empty-state mark, giving one a second sienna path, or drawing any of them in literal hex instead of the two tokens (§3.15)
- Drawing celebration subjects in the marker style — trophies, medals, badges, flags, confetti hands. The house illustration style does not reopen the ledger voice or the streak/badge/confetti ban above (§3.2, §6)
- Putting a mark beside a figure, on a repeating row (a week row, a day column, a pace bar), or anywhere that is not a blank moment (§3.15)
- Scaling the loader's bars instead of translating them, or clustering their phases back into the first third of the cycle (§3.15)
- Giving the loader or the capture receipt a second colour, or spreading the icon's pink wash to either of them — the wash is icon-only and is a tint of the sienna, not a third hue (§3.15)
- Reusing `FRAME`'s numbers after changing the drawing without re-measuring `getBBox()` (§3.15)
- Running the send-arrow spinner and the capture receipt at the same time, or giving the receipt a paper fill (§3.8, §3.15)
- Reintroducing separate `icon-maskable-*.png` files, or giving the `any` icon a full-bleed framing — a launcher masks whatever it picks, so both purposes ride one circle-safe file (§3.11)
- Putting `theme_color` back in `manifest.json`, in any colour — it paints the phone's bottom bar the same in both themes (§3.11)
- Deriving an icon scale from `getBBox()` — measure the furthest ink pixel (§3.15)
- Adding a cache to `sw.js` without a version string and an activate-time cleanup, or growing it
  into an offline shell (§3.11)
- Bringing back push, Firebase, or `firebase-messaging-sw.js` — `sw.js` is an installability
  worker and is not a foothold for any of that (§3.11)
- Merging `RECEIPT_PROMPT` into `EXTRACT_PROMPT`, or applying its one-transaction rule to the text path — a text capture's several entries are distinct purchases (§2)
- Offering `Combine into one entry` on a text capture, or auto-combining a photo's rows without the user asking (§3.8)
- Any new backend endpoints, LLM calls, or paid services (the `read` action is the one deliberate exception, for privacy)
- Reading the Sheet from the page directly (GViz or any public URL), putting a shared key back in source, or link-sharing the Sheet (§1, §2)

---

## 7. History

The full change history — what each pass built, why each fork was taken, where shipped work
deviated from its brief, and the verification record — is the **`alfred-history` skill**. Not
loaded by default; invoke it for the reasoning behind a past decision, or to resolve a roadmap
phase name referenced in an `index.html` comment.

---

## 8. Key Learnings & Principles

**Testing & verification**

- **Verification and regression testing are different jobs, and doing the first well hides that you aren't doing the second.** Every suite this app had was rigorous, ran once, and was deleted. The question that separates them: *would this catch a break introduced three sessions from now?*
- **A bug invisible in the author's own timezone will live forever.** `new Date(iso)` parses UTC midnight; `getMonth()`/`getDate()` read local. At UTC+8 the app was correct by geography while 24 call sites were wrong by construction. Anything environmental (timezone, locale, DST) needs the *matrix*, not a run.
- **Reach for a property test when two implementations must agree.** `recurrenceDates()` enumerates and `nextOccurrence()` computes analytically; nothing held them in step, and examples hide the disagreement on the 29th of a leap February.
- **Extracting for testability is a code move, not a rewrite.** The moment an extraction also "improves" the logic, nothing can tell you which half broke it.
- **When the verification loop is structurally blind to a failure mode, stop fixing and start removing.** The FAB long-press passed 104/104, then 141/141, then 180/180, and failed on a real phone every time. **Three green runs against a defect that never moves is itself a result** — the loop can't see the bug, so every further fix is a guess with a passing test attached.
- **`| tail -n` on a test summary can hide the failure line.** Playwright prints `N failed` ABOVE `N passed`, so `tail -2` showed a green-looking "1 skipped / 61 passed" while two checks were failing — and the negative control run against that same broken probe reported "1 failed", which read as the control working. **Grep the summary for failed/passed/skipped rather than tailing it**, and treat a control that fails for an unknown reason as unproven.
- **A tool that refuses to perform an action has told you something an assertion could not.** Playwright wouldn't click the relocated icons and named the intercepting element — that report *was* the bug. "Is this visible button clickable" is not a question you write a probe for. Read a refusal as a finding before reaching for `{ force: true }`.
- **A context-level emulation option and the runtime call that does the same thing are not guaranteed interchangeable.** Playwright's `reducedMotion` project option and `page.emulateMedia()` are documented as equivalent; only the runtime call reliably reached `matchMedia()` before the page's script ran. Harmless for a check reading *computed CSS*, silently wrong for one reading a JS flag captured once at parse time. **A new probe has to be proven to fail before it's trusted to pass.**
- **Remove the feature, keep the findings** — the platform learnings are the most transferable thing a failed attempt produces.

**CSS & platform**

- **`stroke-dasharray` and a non-uniform `viewBox` do not compose.** Under `preserveAspectRatio="none"` with `vector-effect: non-scaling-stroke`, Chrome lays the dash pattern out along the **device-space** path while the dash values stay in user units. A dasharray meant to cover the whole path covers a fraction of it, and the "solid" line renders as chunks — with no error and a passing DOM assertion, since the `d` attribute is perfectly correct. `pathLength` does not reconcile the two. Animate scale or opacity instead, and **look at the pixels** — this one is invisible to every probe that reads markup.
- **A scroll timeline on an unscrollable document is INACTIVE, and an inactive timeline's keyframes do not apply at all.** Any property an animation gates falls back to the base rule — which makes the *base rule* the value that has to be safe. Write the gate so the un-animated state is the **closed** one: turning something **on** in keyframes works; turning it **off** only works while the timeline happens to be live.
- **A scroll-driven animation of a custom property is not off the main thread.** Only transform/opacity/filter/backdrop-filter get the compositor. The win is "no JS", not "no work" — and the cost scales with the number of `var()` consumers.
- **In a variable font, `font-variation-settings` beats `font-weight` — and hides it.** `getComputedStyle().fontWeight` reports the declared value either way, so the DOM agrees with the CSS and only the pixels disagree. Assertions about weight must measure rendered ink, with the real variable font loaded.
- **An element whose GROUND travels with it needs one value, not two — the mirror of the two-grounds rule.** The pig's `$` and coin outline are drawn on the coin, a saturated fill the drawing carries everywhere; every other line in the same drawing sits on the page and must invert on dark. Flipping the coin's ink along with the rest puts warm-white on gold at ~1.8:1 and blanks the one element that says *money*, while the light theme stays perfect — so the check has to resolve the token and run in both themes, not just read the markup.
- **A token that has to read on two grounds needs two values.** Its sharpest form: a *fill* and the *ink drawn on top of it* are one such pair. Porting the icon's pale-pink body into the app kept the light theme perfect and, on dark, put warm-white ink on pale pink — the outline vanished into its own fill and the drawing became a blob. **A shadow is the case with no solution:** it must be darker than its ground, and on a near-black surface no value is, so it is dropped rather than re-tinted.
- **A soft keyboard does not resize the page any more, and `position: fixed` is what that breaks.** Chrome's default `interactive-widget` is `resizes-visual`: only the *visual* viewport shrinks, so a `fixed; inset: 0` overlay keeps its full height and anything anchored near its bottom ends up **behind** the keyboard, unreachable by scrolling because there is nothing to scroll. `interactive-widget=resizes-content` restores the old resize-the-layout behaviour. ⚠️ It is a different key from `viewport-fit` and does **not** un-zero `env()` — assert that, or the next reader assumes the worse trap was sprung.
- **A tap that blurs a focused field moves the thing it is tapping.** The blur dismisses the keyboard, the viewport resizes, and the element under the finger has shifted by the time `click` is dispatched from `pointerup` — so the first tap does nothing but close the keyboard. `preventDefault()` on `pointerdown` suppresses the focus change and leaves `click` intact. **The fix is at the mechanism, not the timing**: no delay is being raced, so unlike the FAB long-press there is nothing here that a device can decide differently.
- **A probe that cannot move the thing it is checking is not a probe.** `page.dispatchEvent(el, 'pointerdown')` never moves focus, so a focus-retention check written with it passes against the broken code and the fixed one alike. The tell is the same as always — run it against the pre-fix file first — and the general form is that **synthetic events skip exactly the default behaviours a fix like this exists to suppress.**
- **An environment knob the harness fakes for free can never be a control for the knob.** `setViewportSize()` shrinks the layout viewport whatever `interactive-widget` says, so a short-viewport check proves the geometry and says nothing at all about the meta tag. Keep such a check if it floors something real, but **label what it does not prove** — an unlabelled vacuous pass is worse than no check.
- **`env(safe-area-inset-*)` does nothing without `viewport-fit=cover`.** Without that meta every `env()` resolves to `0px`, so a stylesheet can be full of inset arithmetic that has never once been evaluated — and the check passes because both sides are zero.
- **A compositing layer that nothing invalidates never repaints.** When the browser won't invalidate a layer, ask it to: drop the filter for one frame and put it back.
- **A cancelled file picker fires nothing.** No `change`, no reliable `cancel` — so a flag set before opening one outlives the gesture and is still set at the user's next, unrelated pick. Read-and-clear at the top of the handler.
- **A control that is also a gesture target needs the click EATEN, not out-raced.** `click` is its own task after `pointerup`, so a `setTimeout(…, 0)` clearing the "was this a drag?" flag can lose. Clear it inside the click handler. Same family: an inline `onclick` is registered at parse time, so no later listener can suppress it.
- **A gesture committed by a single timer callback has a single point of failure — two on a phone.** The callback slips under main-thread load, *and* the platform's own long-press steals the pointer. **A cancelled touch dispatches no `click`**, so the tap fallback doesn't run either and the gesture produces *nothing at all*. Commit on **elapsed time** checked at every end-of-gesture path, idempotently.
- **A threshold that races the platform needs margin measured against the platform, not your other component.** Write down *what* the number has to beat, or the next person tunes it against the wrong thing.
- **An app's own startup work is the load that breaks its startup-time interactions.** Anything documented as "never awaited, must not delay first paint" belongs in `requestIdleCallback` — un-awaited still runs *now*.
- **A horizontal transform + `position:fixed; right:0` = a mobile zoom trap** (§3.2). Caught by measuring `scrollWidth`, not by eye.
- **Chart.js custom canvas draws must be gated by `canvas.id`** — ungated plugins bleed onto every chart on the page.
- **A looping animation whose first and last keyframe differ stutters once per cycle, and nothing reports it.** The markup is identical, the computed styles are identical, every DOM assertion passes; the defect exists only between the last frame and the first. Write loops symmetric, and assert it by reading the keyframe rule itself — that is the one place the discontinuity is visible to a test.
- **Two nouns that share a silhouette are one drawing, whatever you name them in the source.** An envelope is a rectangle with a V and a dot; a wallet is a rectangle with a line and a dot. At 60px the difference was a single stroke's angle, and the variable was called `wallet` so nothing in the code disagreed. Marks in a set have to be told apart by SHAPE — the arch handle that made it a bag is the kind of difference that survives — and the check is to render them side by side, which is also the only place the collision is visible.
- **A geometry helper that smooths is not a geometry helper that draws.** `stroke()` runs its points through chaikin twice, so a four-point rectangle comes out as a lozenge; `box()` exists because a drawn rectangle needs corners that survive. Reaching for the general primitive produced a cereal bowl where an open box was intended, with correct path data and a passing suite.
- **Size a detail against the RENDERED mark, not its user units.** The cycle mark's arrowheads were geometrically right and invisible at 60px, leaving two arcs that read as a broken ring. Anything that has to be *seen* — an arrowhead, a tick, a glyph — is sized by looking, at the size it ships at.
- **A drawn mark cannot be transformed as freely as a solid one.** `scaleY(0.25)` on a filled rounded rect is a squash; on a drawn ~10-unit outline it closes the interior and reads as a blob. Any transform on generated line art has to be judged on rendered frames, not on the transform's numbers. **The fix is usually a different transform, not a gentler one** — the loader's bars translate, which distorts nothing at any amplitude and left the squash-floor tuning with nothing to tune.
- **A shared scale factor over elements of different sizes is not a shared motion.** Scaling four bars of 110/150/190/230 by the same 0.5→1 moves the tall one twice as far as the short one, so the shape the mark exists to show — an ascending chart — flattens to four equal stubs halfway through every cycle and springs back. Every keyframe is correct; the silhouette *between* them is the defect. Equal-distance motion (a translate) is the shape-preserving choice.
- **A stagger shorter than a cycle divided by the number of elements makes a lump, not a wave.** Four bars 120ms apart in a 1000ms loop all move in the first third and then nothing moves — read as a stutter even though the timing function is perfectly smooth. Spread phases evenly across the cycle.
- **Reading `.cssRules` on a cross-origin stylesheet throws, and one bad sheet kills the whole `page.evaluate`.** The app linked Google Fonts until 2026-12-30, so any probe that walks `document.styleSheets` must `try/catch` per sheet — otherwise it fails against perfectly correct CSS and looks like a real finding.

**Design & interaction**

- **A term the reader can look up, paired with a sentence that explains it, beats a euphemism that teaches nothing.** Renaming the distribution card's lines to "Typical day" and "Average" dodged the jargon and left the reader with two vague words and no way to learn the real ones. `Median`/`Mean` plus one sentence saying how to read them is both more precise and more teachable. The judgement call is per-term, not blanket: `P90` still goes, because a percentile can't be explained in half a clause.
- **A label nudged off its own reference line labels the wrong value.** Clamping a label's position to keep it on the card silently moves it away from the mark it names. Change which END of the label is pinned instead — the anchor moves, the position doesn't.
- **An empty state is a sentence, and a state that shows the same sentence for two different situations is telling one of them a lie.** Alfred's first-run card told a person who had just opened a valid `?user=` link to go and open their `?user=` link. The tell is that the copy was written for the *cause* the author had in mind rather than derived from the flag that distinguishes the cases — here, `activeUser`, which was already sitting there.
- **A state with no way out is not a state, it is a dead end.** The failed load offered bare red text: no retry, no explanation, and semantic red doing alarm duty for a connection problem when it is reserved for money. A card, a sentence and a button cost three lines.
- **If everything is reassuring, nothing is an alert.** Reserve semantic colour and solid fills for what has gone wrong; state the ordinary case in words.
- **Emoji are a third colour system** — an emoji glyph in a tinted chip carries the OS font's palette alongside the app's ink and the category's hue. Inline SVG inheriting `currentColor` makes the chip one hue and themeable for free.
- **A control that must be tapped should look like a slot, not a mark.** Seven bars on a card read as a chart; seven bars in seven tinted slots read as buttons.
- **Pad a tap target, don't shrink it to the visual.**
- **When a mark is also the tap target, don't encode magnitude on the axis that sizes the target.** Encoding spend in segment *width* made a quiet day a 14px sliver — and that segment was the only route into the day.
- **A fraction of the container is not a size.** `flex: 0 0 calc(100% / 7)` turns a 48px-tall column into a 200px-wide slab on desktop. Anything whose *proportions* carry meaning needs a cap.
- **A chrome element is usually doing an invisible job as well as its visible one.** The header was also supplying the status-bar inset and the sticky offset the Logs scroll subtracted. Before deleting a layout element, grep for what *measures* it, not just what styles it.
- **Move labels off the canvas the moment there's DOM that can hold them.** ~100 lines of hand-rolled canvas layout said what a plain list says for free, with real text, theme tokens and existing animations.
- **A metric is more useful paired with its baseline** (the pace bar needed the "Today" marker).
- **An accelerator is never worth making the primary control feel unreliable.** Weigh a shortcut against the confidence cost on the thing it's attached to, not the taps it saves.
- **Steal patterns, not palettes.** Refs gave the *structure*; reskinning into Alfred's tokens kept one coherent system.
- **One shared component beats per-tab cards.**
- **Always eyeball mobile widths, not just desktop.**
- **Variable-radius pie needs restraint** — and it was retired entirely on a donut, where scaling `outerRadius` alone reads as varying *ring thickness*.

**Data & architecture**

- **Normal spend and big spend are two behaviours, and one average describes neither.** A mean sat between a cluster of ordinary days and a handful of large ones and reported a day the user never has. Model them separately — one median for the normal days, one buffer for the outliers — and never blend them back together. The corollary is a units trap: once a metric is per-*spending*-day, it can no longer be multiplied by calendar days.
- **Two figures the user will compare must come from ONE call, not two matching formulas.** The forecast was computed twice, identically, in two functions; the moment one changed they would have disagreed on screen about whether the month was overspending. A shared, memoised function is the fix — a comment promising they agree is not.
- **Two doors onto the same state must be built from the same list.** The picker offered only months holding data; the swipe was specced against calendar months. The disagreement is invisible until a user swipes into a month the picker refuses to show. Derive a second affordance from the first one's data, not from the underlying domain.
- **"The topmost thing currently intersecting" is not a position readout.** It's asymmetric — scroll back and the item you're returning to has already left the band, so the readout latches on where you were. Use the observer as a *trigger* and resolve geometrically against a single line.
- **"N months back" is not the same question as "N months of data."** Anything whose label promises what a tap will reveal must be counted the second way. **Fixtures for this need a deliberate gap.**
- **The second drill-in is a caller, not a component.** Two sheets means two sets of chrome, two focus chains, and two places for the hand-off to drift.
- **Two overlays never stack — the second closes the first.** `trapModalFocus` holds exactly one trap, so a sheet handing off to another modal must close first; closing restores focus to the trigger, which the next modal adopts as its own return target.
- **When a brief names a mechanism that no longer exists, port the intent, not the mechanism.** Re-deriving the requirement is cheaper than re-reading the spec literally.
- **Array-return schema** is the unlock: one prompt change (always return a list) handles single/multi-entry/multi-day/split with one append loop.
- **Validation philosophy: fix quietly, drop loudly.** Silent coercion for anything fixable; visible drops only for genuinely unwritable rows.
- **Prompt-driven logic needs real-world eyeballing** — unit tests cover only the deterministic guardrails, never the LLM's reasoning.
- **Compute the numbers, let the LLM only phrase them** — the model can never misstate a figure, and the deterministic half ships as a complete offline feature.
- **Single implementation beats duplication** — extraction/validation briefly lived in two repos, exactly the drift risk that made retiring the bot attractive.
- **Digest as pure sheet math** (no LLM) keeps it free and instant, and reusable across surfaces.

**Platform & hosting**

- **A static site can't hold a secret.** Anything needing the OpenAI key goes through Script Properties; public-by-design values are fine in page source; the allow-list guards metered spend.
- **Apps Script can be the whole backend — with two crypto-shaped edges:** no raw Web Push (no ES256/ECDH), so push went through FCM, whose RS256 SA JWT it *can* sign; and FCM's page SDK must be handed our SW registration explicitly on a project-pages path.
- **A manifest can't carry per-user state** — `start_url` is static, so identity needs a localStorage fallback for the installed-app launch path.
- **An Apps Script POST is really a POST plus a followed GET, and the GET can land on `doGet`.** The web app replies 302 to a `script.googleusercontent.com` echo URL; `fetch` follows it as a GET, and when that handshake misses it hits `/exec` instead — so a **`doGet()` return value shows up as the answer to a POST**. A client that calls `res.json()` then shows the user a `JSON.parse` diagnostic naming the first ten characters of that health line. Two lessons: **read the body as text and parse it yourself**, so the failure is yours to word; and **a non-JSON body from a JSON endpoint is a transport fact, not a content fact** — safe to retry on a read-only action, never worth retrying on a real `{error:…}`.
- **An error string that quotes the response body is a stack trace pointing at the server.** `"Project Al"...` matched exactly one string in the whole system; `node -e 'JSON.parse("…")'` reproduced the report character for character before a single line was changed. **Reproduce the message before theorising about the cause** — here it ruled out the model, the prompt and the new parameters in one command.
- **Cross-origin from GitHub Pages needs two things or it silently fails** — `Access-Control-Allow-Origin` on the response (Apps Script sends it), and `text/plain` requests to skip the preflight. Make optional calls non-blocking so an upgrade never becomes a hard dependency.

**The harness lessons live in the `alfred-verification` skill** — negative controls, canvas pixel
reads, clock pinning, synthetic-input traps, and the probes that shipped false passes. Read it
before writing or extending a suite.
