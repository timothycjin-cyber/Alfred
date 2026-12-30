// The committed browser-level regression floor. Reuses openApp() (helpers/app.js)
// for all the plumbing — mocking the sheet, stubbing Chart.js, pinning the
// clock — so a new check here is just the assertion, not a rebuilt harness.
//
// This is NOT a replacement for the throwaway render loop (alfred-verification
// skill): that one is written per-change, with assertions specific to what
// changed, and is expected to be more thorough for anything non-trivial. This
// file is the floor underneath it — "does the app still boot, still switch
// tabs, still let you open the things you should be able to open" — the same
// relationship test/alfred-core.test.js has to per-change logic checks
// (CLAUDE.md §3.12).
'use strict';

const { test, expect } = require('@playwright/test');
const { openApp, USER, TOKEN, fulfillScript } = require('./helpers/app');

test.describe('boot', () => {
  for (const view of ['today', 'logs', 'trends']) {
    test(`${view} renders with no console errors`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await openApp(page, { view });
      await expect(page.locator(`#${view}-view`)).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});

test.describe('layout', () => {
  for (const view of ['today', 'logs', 'trends']) {
    // The mobile zoom trap (CLAUDE.md §3.2): a horizontal transform escaping
    // .container's overflow-x: clip widens the document and mobile browsers
    // zoom to fit. scrollWidth > innerWidth is the tell.
    test(`${view}: no horizontal overflow`, async ({ page }) => {
      await openApp(page, { view });
      const { sw, iw } = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        iw: window.innerWidth,
      }));
      expect(sw).toBeLessThanOrEqual(iw);
    });
  }
});

test.describe('Today hero', () => {
  // The 6-month net bar chart was deleted 2026-10-31 (CLAUDE.md §3.5): six
  // unlabelled bars said nothing the pace card and Trends do not already say.
  // The hero is the label, the figure and the sub-line.
  test('carries no chart and no live-month note', async ({ page }) => {
    await openApp(page, { view: 'today' });
    await expect(page.locator('#hero-amount')).toBeVisible();
    await expect(page.locator('#today-hero canvas')).toHaveCount(0);
    await expect(page.locator('.hero-chart-note')).toHaveCount(0);
  });
});

test.describe('masthead corner', () => {
  // Regression test for the 2026-08-19 bug (CLAUDE.md §3.4, §8): a scroll-
  // driven animation's keyframes do not apply at all on a document too short
  // to scroll, so the pill's pointer-events has to fail CLOSED at rest, not
  // rely on the keyframes to turn it off. This is exactly the class of bug
  // Playwright's own "element intercepts pointer events" refusal caught —
  // keep this test so the same trap can't reopen silently on some other
  // control that ends up sharing the corner.
  test('Logs: masthead-actions buttons receive their own clicks on a short page', async ({ page }) => {
    await openApp(page, { view: 'logs' });
    const scrollable = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight);
    expect(scrollable).toBe(false); // precondition — the fixture is short at rest by design

    for (const label of ['Recurring entries', 'Export transactions']) {
      const btn = page.locator(`#masthead-actions button[aria-label="${label}"]`);
      await expect(btn).toBeVisible();
      const hit = await btn.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return at?.closest('button')?.getAttribute('aria-label') ?? null;
      });
      expect(hit).toBe(label);
    }
  });

  test('lifted pill takes back pointer events once the page scrolls', async ({ page }) => {
    // Trends, not Logs: since Logs filters to one month (2026-09-22) its
    // ledger is rarely tall enough to scroll, and the page HAS to scroll for
    // this check to mean anything — a scroll timeline on a short document is
    // inactive, and the pill then sits at its resting pointer-events: none
    // (§3.4). The gate is on .pill itself, so the tab it is proved on is free.
    await openApp(page, { view: 'trends' });
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeGreaterThan(120);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(500);
    await expect(page.locator('#month-pill')).toHaveCSS('pointer-events', 'auto');
  });
});

test.describe('core interactions', () => {
  test('FAB opens the capture sheet', async ({ page }) => {
    await openApp(page, { view: 'today' });
    await page.click('#global-action-fab');
    await expect(page.locator('#capture-overlay')).toHaveClass(/open/);
  });

  test('Logs: recurring icon opens the recurring modal', async ({ page }) => {
    await openApp(page, { view: 'logs' });
    await page.click('#masthead-actions button[aria-label="Recurring entries"]');
    await expect(page.locator('#recurring-overlay')).toHaveClass(/open/);
  });

  test('Logs: export icon opens the export modal, naming the current month', async ({ page }) => {
    await openApp(page, { view: 'logs' });
    await page.click('#masthead-actions button[aria-label="Export transactions"]');
    await expect(page.locator('#export-overlay')).toHaveClass(/open/);
    await expect(page.locator('#export-month-label')).toHaveText('Aug 2026');
  });

  test('month picker opens from the masthead on Logs', async ({ page }) => {
    await openApp(page, { view: 'logs' });
    await page.click('#masthead-month');
    await expect(page.locator('#month-overlay')).toHaveClass(/open/);
  });

  test('Today masthead is inert — no picker', async ({ page }) => {
    await openApp(page, { view: 'today' });
    await page.click('#masthead-month');
    await expect(page.locator('#month-overlay')).not.toHaveClass(/open/);
  });
});

// ── Logs month filter (2026-09-22) ──────────────────────────────────────────
// Logs draws ONE month. These are the floor under the reversal of the
// append-only scope: months must not accumulate, and going back to a month
// already visited must show that month alone.
test.describe('Logs month filter', () => {
  const ledger = (page) => page.locator('#logs-ledger');
  // Every week row the ledger is drawing, by its date range — the ledger holds
  // ONE month, so these all have to fall inside it.
  const ranges = (page) => page.locator('#logs-ledger .week-range');

  test('Logs opens on the current month and draws only it', async ({ page }) => {
    await openApp(page, { view: 'logs' });
    await expect(ledger(page)).toHaveAttribute('data-ym', '2026-7');   // Aug, 0-indexed
    // No in-ledger month header: the masthead above already names the month.
    await expect(page.locator('#logs-ledger .month-header')).toHaveCount(0);
    for (const r of await ranges(page).allTextContents()) expect(r).toMatch(/Aug/);
  });

  test('the tail steps back a month and swaps the ledger rather than appending', async ({ page }) => {
    await openApp(page, { view: 'logs' });
    // The fixture has a deliberate July gap, so the step back is June.
    await expect(page.locator('.logs-tail')).toHaveText(/show June/);
    await page.click('.logs-tail');
    await expect(ledger(page)).toHaveAttribute('data-ym', '2026-5');
    const rs = await ranges(page).allTextContents();
    expect(rs.length).toBeGreaterThan(0);
    for (const r of rs) expect(r).toMatch(/Jun/);   // August is gone, not stacked
    // June is the oldest month the sheet holds, so the tail closes the ledger.
    await expect(page.locator('.logs-tail')).toHaveCount(0);
    await expect(page.locator('.logs-end')).toHaveText(/Nothing logged before June/);
  });

  test('returning to a month already visited shows that month ALONE', async ({ page }) => {
    // The reported bug: August stayed on the page under June, and coming back
    // to August left both months stacked in the ledger.
    await openApp(page, { view: 'logs' });
    await page.click('.logs-tail');                         // → June
    await expect(ledger(page)).toHaveAttribute('data-ym', '2026-5');
    await page.click('#masthead-month');                    // picker → August
    await page.click('#month-list .lrow[data-y="2026"][data-m="7"]');
    await expect(page.locator('#month-overlay')).not.toHaveClass(/open/);
    await expect(ledger(page)).toHaveAttribute('data-ym', '2026-7');
    const rs = await ranges(page).allTextContents();
    expect(rs.length).toBeGreaterThan(0);
    for (const r of rs) expect(r).toMatch(/Aug/);   // and June did not stay
  });

  test('export follows the month in view', async ({ page }) => {
    await openApp(page, { view: 'logs' });
    await page.click('.logs-tail');                         // → June
    await page.click('#masthead-actions button[aria-label="Export transactions"]');
    await expect(page.locator('#export-month-label')).toHaveText('Jun 2026');
  });
});

// ── Median daily · calibrated forecast · distribution curve ─────────────────
// SPEC_MEDIAN_FORECAST_20260831. The `skewed` fixture is built for these; see
// its header for why the default sheet cannot exercise them.
//
// ⚠️ Figures are read from data-val, never from the rendered text.
// animateCounters() counts up over 1200ms, so a text read lands mid-animation
// (CLAUDE.md §3.12) — and only one of the two projects has reduced motion.

test.describe('median daily', () => {
  test('the detail figures are open on load, with no disclosure to tap', async ({ page }) => {
    await openApp(page, { view: 'today', fixture: 'skewed' });
    await expect(page.locator('#today-detail .detail-panel')).toBeVisible();
    await expect(page.locator('#today-detail-trigger')).toHaveCount(0);
    await expect(page.locator('.tile-chev')).toHaveCount(0);
    // The Expenses tile is a plain block again, not a button.
    await expect(page.locator('#today-tiles button')).toHaveCount(0);
  });

  test('the glance line is gone', async ({ page }) => {
    await openApp(page, { view: 'today', fixture: 'skewed' });
    await expect(page.locator('#today-glance')).toHaveCount(0);
    await expect(page.locator('#today-view')).not.toContainText('across');
  });

  test('the tile reports a median once the month has enough spending days', async ({ page }) => {
    await openApp(page, { view: 'today', fixture: 'skewed' });

    const panel = page.locator('#today-detail');
    await expect(panel.locator('.detail-item').first().locator('.tile-label')).toHaveText('Median Daily');
    // Median of the ten normal days (the two big days are above P90 and are
    // carried by the buffer instead) — 18 and 20 straddle the middle.
    expect(await panel.locator('[data-key="today-avg"]').getAttribute('data-val')).toBe('19');

    // The correction is downward: the old mean projection was 890/19 * 31.
    const forecast = Number(await panel.locator('[data-key="today-fc"]').getAttribute('data-val'));
    expect(forecast).toBeLessThan((890 / 19) * 31);
    expect(forecast).toBeGreaterThan(890); // still projects forward, not just spent-so-far
  });

  test('days 1-7 fall back to the mean', async ({ page }) => {
    await openApp(page, { view: 'today', fixture: 'skewed', date: '2026-08-05T09:00:00+08:00' });
    await expect(page.locator('#today-detail .detail-item').first().locator('.tile-label'))
      .toHaveText('Average Daily');
  });

  test('the pace strip follows the calibrated forecast, not the mean', async ({ page }) => {
    // The skewed fixture's RM 1200 income sits between the two forecasts: the
    // old mean projection (~1452) overshoots it, the calibrated one (~1111)
    // does not. Trap #5 — the strip firing LESS often is the correction.
    await openApp(page, { view: 'today', fixture: 'skewed' });
    const strip = page.locator('.income-bar-status');
    await expect(strip).toHaveClass(/under/);
    await expect(strip).toContainText('on track');
  });

  test('spent past the month line but forecast under budget says both halves', async ({ page }) => {
    // Skewed fixture: 890 of 1200 spent (74%) on day 19 of 31 (61%) — the Spent
    // bar is past the Month line, yet the forecast clears the budget. The strip
    // must not read a bare "on track" under a bar that visibly leads.
    await openApp(page, { view: 'today', fixture: 'skewed' });
    const strip = page.locator('.income-bar-status');
    await expect(strip).toHaveClass(/under/);
    await expect(strip).toContainText('Ahead of an even pace, but on track to stay within budget');
    await expect(page.locator('.income-bar-fill.spent')).not.toHaveClass(/over/);
  });
});

test.describe('spend distribution', () => {
  test('the curve renders below the patterns grid, marking median and mean', async ({ page }) => {
    await openApp(page, { view: 'trends', fixture: 'skewed' });
    const card = page.locator('#spend-distribution');
    await expect(card.locator('.dist-svg')).toBeVisible();
    await expect(card.locator('.dist-line')).toHaveAttribute('d', /^M.+C/);
    await expect(card.locator('.dist-ref')).toHaveCount(2);

    const labels = card.locator('.dist-ref-lbl');
    await expect(labels).toHaveCount(2);
    await expect(labels.first()).toContainText('Median');
    await expect(labels.first()).toContainText('RM 19.00');
    await expect(labels.nth(1)).toContainText('Mean');
    await expect(labels.nth(1)).toContainText('RM 74.17');   // 890 / 12 spending days

    // The lines carry their real names, and the sentence below teaches them.
    // "P90" stays banned: a percentile is the one term the copy cannot explain
    // in passing, and it is the term this pair replaced.
    await expect(card).not.toContainText('P90');
    await expect(card).not.toContainText('percentile');

    // The note EXPLAINS the lines; it does not re-quote them. The labels
    // already carry the figures, and repeating them made it a caption.
    const note = card.locator('.dist-note');
    await expect(note).toContainText('median line');
    await expect(note).toContainText('mean line');
    expect(await note.textContent()).not.toMatch(/RM|\d/);

    // The labels always sit on two rows: Mean on top, Median below — so they
    // cannot overlap however close the lines are.
    await expect(labels.first()).toHaveClass(/row2/);   // Median, lower
    await expect(labels.nth(1)).toHaveClass(/row1/);    // Mean, higher
    const [med, mean] = [await labels.first().boundingBox(), await labels.nth(1).boundingBox()];
    expect(mean.y + mean.height).toBeLessThanOrEqual(med.y + 0.5);

    // It sits between the patterns grid and the cumulative card.
    const order = await page.evaluate(() => Array.from(
      document.querySelectorAll('#trends-view > div')).map((n) => n.id));
    expect(order.indexOf('spend-distribution')).toBe(order.indexOf('spending-patterns') + 1);
    expect(order.indexOf('spend-distribution')).toBeLessThan(order.indexOf('cumulative-card'));
  });

  test('fewer than three spending days shows copy, not a partial curve', async ({ page }) => {
    // Default fixture on the 5th: only one August spending day has elapsed.
    await openApp(page, { view: 'trends', date: '2026-08-05T09:00:00+08:00' });
    const card = page.locator('#spend-distribution');
    await expect(card.locator('.dist-empty')).toBeVisible();
    await expect(card.locator('.dist-svg')).toHaveCount(0);
    await expect(card.locator('.dist-ref-lbl')).toHaveCount(0);
  });

  test('the curve does not widen the document', async ({ page }) => {
    // The reference labels are absolutely positioned off real data — a label
    // pushed past the card edge is exactly the mobile-zoom trap (CLAUDE.md §3.2).
    await openApp(page, { view: 'trends', fixture: 'skewed' });
    const overflow = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth, win: window.innerWidth,
    }));
    expect(overflow.doc).toBeLessThanOrEqual(overflow.win);
  });
});

test.describe('insight strip', () => {
  test('interprets every chart below it', async ({ page }) => {
    // One observation per chart, in chart order. The skewed fixture has
    // something true to say about all four, so all four must appear.
    await openApp(page, { view: 'trends', fixture: 'skewed' });
    const body = page.locator('#trends-insight .insight-body');
    await expect(body).toBeVisible();

    // ⚠️ The strip types itself in (typewriteInto), so wait for the text to
    // settle rather than reading it on the first tick.
    await expect
      .poll(async () => (await body.textContent()).trim().length, { timeout: 6000 })
      .toBeGreaterThan(80);

    const families = await page.evaluate(() => computeInsightNarrative().families);
    expect(families).toContain('category');      // the donut
    expect(families).toContain('timing');        // the calendar grid
    expect(families).toContain('distribution');  // the spend curve
    expect(families).toContain('pace');          // cumulative spend
    expect(families.length).toBeLessThanOrEqual(4);
    expect(new Set(families).size).toBe(families.length); // no chart twice
  });

  test('says nothing statistical about the curve', async ({ page }) => {
    await openApp(page, { view: 'trends', fixture: 'skewed' });
    const text = await page.evaluate(() =>
      computeInsightNarrative().facts.join(' '));
    expect(text).toContain('typical spending day');
    expect(text).not.toContain('P90');
    expect(text).not.toContain('median');
  });
});

test.describe('loader mark', () => {
  test('is drawn in filled paths, never stroked lines', async ({ page }) => {
    // The whole point of the marker style is that a mark's width varies along
    // its length, which a stroked line cannot do. A `stroke` attribute
    // creeping back in is the regression this guards — it would look like a
    // uniform monoline again and nothing else in the suite would notice.
    await openApp(page);
    const mark = page.locator('#main-loader .loader-mark');
    await expect(mark).toHaveCount(1);
    const shape = await page.evaluate(() => {
      const svg = document.querySelector('#main-loader .loader-mark');
      return {
        paths: svg.querySelectorAll('path').length,
        // ⚠️ Count the ROOT as well as its descendants. querySelectorAll only
        // searches descendants, so a stroke set on the <svg> itself — which
        // every child would inherit, the worst version of this regression —
        // walked straight past the first draft of this check.
        stroked: svg.querySelectorAll('[stroke], [stroke-width]').length
          + (svg.hasAttribute('stroke') || svg.hasAttribute('stroke-width') ? 1 : 0),
        bars: svg.querySelectorAll('.lb').length,
        accent: [...svg.querySelectorAll('path')]
          .filter((p) => p.getAttribute('fill') === 'var(--sienna)').length,
      };
    });
    expect(shape.stroked).toBe(0);
    expect(shape.paths).toBeGreaterThan(5);
    expect(shape.bars).toBe(4);
    expect(shape.accent).toBe(1); // sienna marks exactly one bar, never two
  });

  test('the bounce is seamless — first and last keyframe hold the same value', async ({ page }) => {
    // ⚠️ The regression this guards is invisible to every other check: the
    // previous keyframes grew to scaleY(1), sat there, then JUMPED back to
    // 0.08 at the wrap. The DOM is identical either way; it just stutters
    // once per loop. Read the rule out of the stylesheet and compare the two
    // ends of the cycle.
    await openApp(page);
    const kf = await page.evaluate(() => {
      for (const sheet of document.styleSheets) {
        // ⚠️ Reading .cssRules on a cross-origin sheet throws SecurityError,
        // and one bad sheet kills the whole evaluate. The app links Google
        // Fonts, so this is not hypothetical — it is what made the first
        // draft of this check fail against correct CSS.
        let rules;
        try { rules = sheet.cssRules; } catch { continue; }
        for (const rule of rules) {
          if (rule.type === CSSRule.KEYFRAMES_RULE && rule.name === 'loaderBounce') {
            const at = (k) => [...rule.cssRules].find((r) => r.keyText.split(',')
              .map((s) => s.trim()).includes(k));
            return {
              start: at('0%')?.style.transform,
              mid: at('50%')?.style.transform,
              end: at('100%')?.style.transform,
            };
          }
        }
      }
      return null;
    });
    expect(kf).not.toBeNull();
    expect(kf.start).toBeTruthy();
    expect(kf.start).toBe(kf.end);
    // ⚠️ The bars LIFT, they never squash. scaleY thins the mark's own drawn
    // outline and, because every bar scales by the same factor while their
    // heights differ, flattens the ascending silhouette into four equal stubs
    // halfway through the cycle. Both are invisible to a DOM assertion and
    // both are what "the bounce looks wrong" meant.
    for (const t of [kf.start, kf.mid]) expect(t).not.toMatch(/scale/i);
    expect(kf.mid).toMatch(/translate/i);
  });

  test('reduced motion parks the bars instead of hiding them', async ({ page }) => {
    // Clearing .lb's animation is what drops its translate, so the bars must
    // sit back down on the baseline — a reduced-motion loader with its bars
    // stranded in mid-air would read as broken, not as calm.
    await openApp(page);
    const reduced = await page.evaluate(() =>
      matchMedia('(prefers-reduced-motion: reduce)').matches);
    test.skip(!reduced, 'only meaningful in the reduced-motion project');
    const anim = await page.evaluate(() =>
      getComputedStyle(document.querySelector('#main-loader .lb')).animationName);
    expect(anim).toBe('none');
  });
});

test.describe('capture parse busy state', () => {
  // Hold the parse POST open so the busy state can be looked at. Registered
  // AFTER openApp(), so it wins over the harness's catch-all route.
  async function stallParse(page) {
    await page.route('**/script.google.com/**', () => { /* never fulfilled */ });
  }

  test('the receipt prints while the model reads the entry', async ({ page }) => {
    await openApp(page);
    await stallParse(page);
    await page.evaluate(() => openCaptureModal());
    await page.fill('#capture-input', 'Coffee RM8');
    await page.click('#capture-send-btn');

    const panel = page.locator('#capture-parse');
    await expect(panel).toBeVisible();
    await expect(page.locator('#capture-card')).toHaveClass(/busy/);

    const shape = await page.evaluate(() => {
      const svg = document.querySelector('#capture-parse .capture-receipt');
      return {
        // Same rule as the loader mark: filled tapered paths, no strokes, and
        // the ROOT counts (querySelectorAll searches descendants only).
        stroked: svg.querySelectorAll('[stroke], [stroke-width]').length
          + (svg.hasAttribute('stroke') || svg.hasAttribute('stroke-width') ? 1 : 0),
        rules: svg.querySelectorAll('.cr-rule').length,
        accent: [...svg.querySelectorAll('path')]
          .filter((p) => p.getAttribute('fill') === 'var(--sienna)').length,
      };
    });
    expect(shape.stroked).toBe(0);
    expect(shape.rules).toBe(3);
    expect(shape.accent).toBe(1);
  });

  test('exactly one busy indicator, whichever one the motion setting calls for', async ({ page }) => {
    // The receipt REPLACES the send-arrow spinner — two of them a centimetre
    // apart is noise. Under reduced motion the receipt goes still, so the
    // spinner comes back instead. Never both, never neither.
    await openApp(page);
    await stallParse(page);
    await page.evaluate(() => openCaptureModal());
    await page.fill('#capture-input', 'Coffee RM8');
    await page.click('#capture-send-btn');
    await expect(page.locator('#capture-parse')).toBeVisible();

    const state = await page.evaluate(() => ({
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      spinner: getComputedStyle(document.querySelector('.capture-send'), '::after').content !== 'none',
      printing: getComputedStyle(document.querySelector('.capture-receipt .cr-rule')).animationName !== 'none',
    }));
    expect(state.spinner).toBe(state.reduced);
    expect(state.printing).toBe(!state.reduced);
  });

  test('the receipt is cleared when the parse finishes', async ({ page }) => {
    // parseCapture()'s finally block is the only thing standing between a
    // failed parse and a receipt that prints forever behind an error message.
    await openApp(page);
    await page.route('**/script.google.com/**', (route) =>
      route.fulfill({ contentType: 'application/json', body: '{"error":"nope"}' }));
    await page.evaluate(() => openCaptureModal());
    await page.fill('#capture-input', 'Coffee RM8');
    await page.click('#capture-send-btn');
    await expect(page.locator('#capture-note')).toContainText('Could not read that');
    await expect(page.locator('#capture-parse')).toBeHidden();
    await expect(page.locator('#capture-card')).not.toHaveClass(/busy/);
  });

  // Apps Script answers a POST with a 302 to its echo URL; when that handshake
  // goes wrong the followed GET lands on /exec and doGet()'s plain-text health
  // line comes back instead of the JSON. This is the exact body that produced
  // the reported `Unexpected token 'P', "Project Al"...`.
  const DO_GET_BODY = 'Project Alfred Apps Script is running.';

  test('a non-JSON reply is retried once, and the retry lands', async ({ page }) => {
    await openApp(page);
    let hits = 0;
    await page.route('**/script.google.com/**', (route) => {
      hits += 1;
      if (hits === 1) return route.fulfill({ contentType: 'text/plain', body: DO_GET_BODY });
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ transactions: [{ amount: 8, category: 'Food & Dining', description: 'Coffee', date: '2026-08-19', type: 'Expense' }], dropped: 0 }),
      });
    });
    await page.evaluate(() => openCaptureModal());
    await page.fill('#capture-input', 'Coffee RM8');
    await page.click('#capture-send-btn');

    // The confirm step opening is the whole point: the user never sees the miss.
    await expect(page.locator('#modal-overlay')).toHaveClass(/open/);
    await expect(page.locator('#modal-title')).toHaveText('Confirm entry');
    await expect(page.locator('#modal-amount')).toHaveValue('8');
    expect(hits).toBe(2);
    await expect(page.locator('#capture-parse')).toBeHidden();
  });

  test('two non-JSON replies stop, and the note is copy rather than a JSON error', async ({ page }) => {
    await openApp(page);
    let hits = 0;
    await page.route('**/script.google.com/**', (route) => {
      hits += 1;
      route.fulfill({ contentType: 'text/plain', body: DO_GET_BODY });
    });
    await page.evaluate(() => openCaptureModal());
    await page.fill('#capture-input', 'Coffee RM8');
    await page.click('#capture-send-btn');

    const note = page.locator('#capture-note');
    await expect(note).toContainText('Could not reach Alfred');
    // The regression: a JSON.parse diagnostic was being shown to the user.
    await expect(note).not.toContainText('JSON');
    await expect(note).not.toContainText('Project Al');
    expect(hits).toBe(2); // one retry, not a loop
    await expect(page.locator('#capture-parse')).toBeHidden();
    await expect(page.locator('#capture-card')).not.toHaveClass(/busy/);
  });

  test('the latency probe records a round trip and stays silent without ?debug=1', async ({ page }) => {
    // Scaffolding for the gpt-5.6-luna speed question (CLAUDE.md §6 item 13).
    // It must leave no trace in the UI: no toast, no note, nothing on screen.
    await openApp(page);
    await page.route('**/script.google.com/**', (route) =>
      route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ transactions: [], dropped: 0, ms: 1234 }),
      }));
    await page.evaluate(() => openCaptureModal());
    await page.fill('#capture-input', 'Coffee RM8');
    await page.click('#capture-send-btn');
    await expect(page.locator('#capture-note')).toContainText('Nothing to log');

    const recorded = await page.evaluate(() => JSON.parse(localStorage.getItem('alfred_parse_timings') || '[]'));
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({ kind: 'text', attempt: 1, outcome: 'ok', modelMs: 1234 });
    expect(recorded[0].totalMs).toBeGreaterThanOrEqual(0);
    await expect(page.locator('#toast')).not.toHaveClass(/show/);
  });

  test('a backend refusal is NOT retried', async ({ page }) => {
    // {error:…} is a real answer. Repeating it just burns another LLM call.
    await openApp(page);
    let hits = 0;
    await page.route('**/script.google.com/**', (route) => {
      hits += 1;
      route.fulfill({ contentType: 'application/json', body: '{"error":"user not allowed"}' });
    });
    await page.evaluate(() => openCaptureModal());
    await page.fill('#capture-input', 'Coffee RM8');
    await page.click('#capture-send-btn');
    await expect(page.locator('#capture-note')).toContainText('user not allowed');
    expect(hits).toBe(1);
  });
});

// The reported bug: with the soft keyboard up, the capture sheet's send arrow
// took two taps — the first only dismissed the keyboard. Two separate causes,
// two separate fixes, one check each.
test.describe('capture sheet survives the soft keyboard', () => {
  test('tapping send does not blur the input', async ({ page }) => {
    // A blur dismisses the phone keyboard, which resizes the viewport under the
    // finger, so the button has moved by the time `click` is dispatched. The
    // pointerdown preventDefault keeps focus in the input; the click still fires.
    await openApp(page);
    await page.route('**/script.google.com/**', () => { /* held open */ });
    await page.evaluate(() => openCaptureModal());
    await page.click('#capture-input');
    await page.fill('#capture-input', 'Coffee RM8');
    expect(await page.evaluate(() => document.activeElement.id)).toBe('capture-input');

    await page.click('#capture-send-btn');
    // The click still reached its handler — the parse is in flight.
    await expect(page.locator('#capture-card')).toHaveClass(/busy/);
    // ...and focus never left the field, so the keyboard never dropped.
    expect(await page.evaluate(() => document.activeElement.id)).toBe('capture-input');
  });

  test('the whole capture row keeps focus, not just send', async ({ page }) => {
    // The clip and camera buttons sit in the same row and have the same problem.
    // ⚠️ A dispatched pointerdown does NOT move focus, so a synthetic-event
    // version of this check passes against the broken code. It has to be a real
    // click — which opens a file chooser, hence the handler.
    await openApp(page);
    page.on('filechooser', (fc) => fc.setFiles([]).catch(() => {}));
    await page.evaluate(() => openCaptureModal());
    await page.click('#capture-input');
    for (const id of ['capture-gallery-btn', 'capture-camera-btn']) {
      await page.click(`#${id}`);
      expect(await page.evaluate(() => document.activeElement.id)).toBe('capture-input');
    }
  });

  test('the keyboard shrinks the layout viewport, and env() stays inert', async ({ page }) => {
    // interactive-widget=resizes-content is what puts the fixed overlay ABOVE
    // the keyboard instead of behind it. ⚠️ It must not drag viewport-fit=cover
    // in with it — that would un-zero every env(safe-area-inset-*) at once and
    // shift the whole FAB cluster's derived geometry (CLAUDE.md §3.3).
    await openApp(page);
    const meta = await page.getAttribute('meta[name="viewport"]', 'content');
    expect(meta).toContain('interactive-widget=resizes-content');
    expect(meta).not.toContain('viewport-fit');

    const inset = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
      document.body.appendChild(probe);
      const v = getComputedStyle(probe).paddingBottom;
      probe.remove();
      return v;
    });
    expect(inset).toBe('0px');
  });

  test('send is reachable once the viewport shrinks to keyboard height', async ({ page }) => {
    // ⚠️ NOT a control for the meta tag — setViewportSize() shrinks the layout
    // viewport whatever `interactive-widget` says, so this passes against the
    // broken markup too. It is a GEOMETRY floor: it holds the sheet's 158px
    // bottom padding and its content honest at the height the keyboard leaves,
    // which is what would break next if the sheet grew a row.
    await openApp(page);
    await page.route('**/script.google.com/**', () => { /* held open */ });
    await page.setViewportSize({ width: 390, height: 544 }); // 844 less a ~300px keyboard
    await page.evaluate(() => openCaptureModal());
    const btn = page.locator('#capture-send-btn');
    await expect(btn).toBeInViewport({ ratio: 1 });
    await page.fill('#capture-input', 'Coffee RM8');
    await btn.click({ timeout: 3000 }); // a refusal here names whatever intercepts it
    await expect(page.locator('#capture-card')).toHaveClass(/busy/);
  });
});

test.describe('capture sheet sits on the keyboard', () => {
  // With the keyboard up the nav cluster is hidden behind the overlay, so the
  // 158px reserve that clears it is empty space: the sheet floated high above
  // the keyboard. A >150px height drop at the same width must drop the reserve.
  test('the sheet drops to the keyboard, and back up without it', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => openCaptureModal());
    const gap = () => page.evaluate(() =>
      window.innerHeight - document.querySelector('#capture-overlay .modal-sheet').getBoundingClientRect().bottom);
    const sz = page.viewportSize();
    await expect.poll(gap).toBeGreaterThan(150);

    await page.setViewportSize({ width: sz.width, height: sz.height - 300 });
    await expect(page.locator('html')).toHaveClass(/kbd-open/);
    await expect.poll(gap).toBeLessThan(30);

    await page.setViewportSize(sz);
    await expect(page.locator('html')).not.toHaveClass(/kbd-open/);
    await expect.poll(gap).toBeGreaterThan(150);
  });

  test('the printing receipt fits the sheet with the keyboard up', async ({ page }) => {
    // Reported on a phone: with the keyboard up the sheet is ~450px of
    // viewport, and the 118px receipt pushed "Enter manually instead" off the
    // bottom of the sheet behind a scrollbar. Under kbd-open the receipt sits
    // small, beside its copy, so the whole sheet fits without scrolling.
    await openApp(page);
    await page.route('**/script.google.com/**', () => { /* held open */ });
    await page.evaluate(() => openCaptureModal());
    const sz = page.viewportSize();
    await page.setViewportSize({ width: sz.width, height: 400 }); // a short phone, or a large font scale
    await expect(page.locator('html')).toHaveClass(/kbd-open/);
    await page.fill('#capture-input', 'Coffee RM8');
    await page.click('#capture-send-btn');
    await expect(page.locator('#capture-parse')).toBeVisible();
    const sheet = page.locator('#capture-overlay .modal-sheet');
    await expect.poll(() => sheet.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
    await expect(page.locator('.capture-manual')).toBeInViewport({ ratio: 1 });
  });

  test('a URL-bar-sized height change is not the keyboard', async ({ page }) => {
    await openApp(page);
    const sz = page.viewportSize();
    await page.setViewportSize({ width: sz.width, height: sz.height - 56 });
    await page.waitForTimeout(100);
    await expect(page.locator('html')).not.toHaveClass(/kbd-open/);
  });
});

test.describe('capture row order', () => {
  // Camera LEFT of the input, clip right of it, send last. Order is markup
  // only — no CSS or JS keys on position — which is exactly why it needs a
  // check: a swap is invisible to every other assertion in this file.
  test('camera, input, clip, send', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => openCaptureModal());
    const ids = await page.evaluate(() =>
      [...document.querySelectorAll('#capture-card > button, #capture-card > input[type="text"]')]
        .map((el) => el.id));
    expect(ids).toEqual([
      'capture-camera-btn', 'capture-input', 'capture-gallery-btn', 'capture-send-btn',
    ]);
  });

  test('each icon still opens its own file input', async ({ page }) => {
    // The onclick targets a file input by id, so a swap that dragged the wrong
    // handler along would send the camera button to the gallery. Reading the
    // chooser's element is the only way to see which input actually opened.
    await openApp(page);
    await page.evaluate(() => openCaptureModal());
    for (const [btn, input] of [
      ['capture-camera-btn', 'capture-camera-file'],
      ['capture-gallery-btn', 'capture-gallery-file'],
    ]) {
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.click(`#${btn}`),
      ]);
      expect(await chooser.element().evaluate((el) => el.id)).toBe(input);
      await chooser.setFiles([]).catch(() => {});
    }
  });
});

test.describe('receipt split folds back into one entry', () => {
  // A receipt photo is one purchase, but the model sometimes returns it split
  // by line item. The prompt is the primary fix (apps-script/Code.gs's
  // RECEIPT_PROMPT) and lives server-side; this is the client's escape hatch
  // for when it still splits. Driven through openReviewModal() directly —
  // these are top-level function declarations in a non-module inline script,
  // so they are on window, and the parse POST is not involved.
  const receipt = [
    { type: 'Expense', amount: 12.5, category: 'Food & Dining', description: 'Nasi lemak', date: '2026-08-11' },
    { type: 'Expense', amount: 31.9, category: 'Shopping & Groceries', description: 'Detergent', date: '2026-08-11' },
    { type: 'Expense', amount: 4.2, category: 'Food & Dining', description: 'Teh ais', date: '2026-08-11' },
  ];

  test('a photo split by item offers Combine, and sums to the total', async ({ page }) => {
    await openApp(page);
    await page.evaluate((rows) => openReviewModal(rows, 'web-image'), receipt);
    const combine = page.locator('#review-combine-btn');
    await expect(combine).toBeVisible();

    await combine.click();
    // Hands off to the ordinary confirm modal — the only place every field is
    // editable. The review row edits amounts alone.
    await expect(page.locator('#review-overlay')).not.toHaveClass(/open/);
    await expect(page.locator('#modal-overlay')).toHaveClass(/open/);
    expect(await page.inputValue('#modal-amount')).toBe('48.6');
    // Category comes from the LARGEST row, not the first — a big grocery run
    // must not be filed under the small snack above it on the receipt.
    expect(await page.inputValue('#modal-category')).toBe('Shopping & Groceries');
    expect(await page.inputValue('#modal-date')).toBe('2026-08-11');
  });

  test('a TEXT capture is never offered Combine', async ({ page }) => {
    // "lunch RM15, grab RM9" is two distinct purchases; adding them up would
    // be wrong. This is the control that keeps the offer photo-only.
    await openApp(page);
    await page.evaluate((rows) => openReviewModal(rows, 'web'), receipt);
    await expect(page.locator('#review-combine-btn')).toBeHidden();
  });

  test('mixed Expense/Income rows are never offered Combine', async ({ page }) => {
    await openApp(page);
    await page.evaluate((rows) => openReviewModal(
      [rows[0], { type: 'Income', amount: 50, category: 'Reimbursement', description: 'Claim', date: '2026-08-11' }],
      'web-image',
    ), receipt);
    await expect(page.locator('#review-combine-btn')).toBeHidden();
  });

  test('the offer disappears once rows are removed down to one', async ({ page }) => {
    await openApp(page);
    await page.evaluate((rows) => openReviewModal(rows, 'web-image'), receipt);
    await expect(page.locator('#review-combine-btn')).toBeVisible();
    await page.evaluate(() => { removeReviewRow(0); removeReviewRow(0); });
    await expect(page.locator('#review-combine-btn')).toBeHidden();
  });
});

test.describe('masthead brand mark', () => {
  test('rides in the right slot on Today only', async ({ page }) => {
    await openApp(page, { view: 'today' });
    await expect(page.locator('#masthead-brand')).toBeVisible();
    await expect(page.locator('#masthead-actions')).toBeHidden();

    for (const view of ['logs', 'trends']) {
      await page.evaluate((v) => switchView(v), view);
      await expect(page.locator('#masthead-brand')).toBeHidden();
    }
    // ...and the Logs actions still get the slot to themselves.
    await page.evaluate(() => switchView('logs'));
    await expect(page.locator('#masthead-actions')).toBeVisible();
  });

  test('does not change the masthead height or --pill-travel on any tab', async ({ page }) => {
    // CLAUDE.md §3.4: anything added to the right slot must leave the
    // masthead's height and the pill's measured travel alone. The mark is
    // 38px against .month-btn's 44px floor and align-self: center, so the
    // month-button is still what sets the height — this is what proves it.
    await openApp(page, { view: 'today' });
    const seen = [];
    for (const view of ['today', 'logs', 'trends']) {
      await page.evaluate((v) => switchView(v), view);
      await page.waitForTimeout(120);
      seen.push(await page.evaluate(() =>
        document.getElementById('masthead').getBoundingClientRect().height));
    }
    expect(new Set(seen).size).toBe(1); // identical on all three tabs
  });

  test('states nothing and takes no tab stop', async ({ page }) => {
    // It is decoration: not a button, hidden from the accessibility tree, and
    // never a focus target. A brand mark that announces itself is noise.
    await openApp(page, { view: 'today' });
    const info = await page.evaluate(() => {
      const el = document.getElementById('masthead-brand');
      const svg = el.querySelector('.masthead-pig');
      return {
        buttons: el.querySelectorAll('button, a, [tabindex]').length,
        ariaHidden: svg.getAttribute('aria-hidden'),
        // Same style rule as every other mark from this nib.
        stroked: svg.querySelectorAll('[stroke], [stroke-width]').length
          + (svg.hasAttribute('stroke') || svg.hasAttribute('stroke-width') ? 1 : 0),
        // The coin is the accent, and it is GOLD rather than sienna — a gold
        // coin is what makes the drawing read as money at a glance.
        accent: [...svg.querySelectorAll('path')]
          .filter((p) => p.getAttribute('fill') === 'var(--coin)').length,
        // ⚠️ The coin's own ink must NOT be the page's ink. --loader-ink
        // inverts to warm-white on dark; on a light gold coin that is ~1.8:1
        // and the `$` disappears. This spec runs in a light project AND a
        // dark one, so asserting the resolved value here catches a dark
        // override being added later — the light theme would still look
        // perfect and only the dark run would fail.
        coinInk: getComputedStyle(document.documentElement)
          .getPropertyValue('--coin-ink').trim().toLowerCase(),
        coinInkPaths: [...svg.querySelectorAll('path')]
          .filter((p) => p.getAttribute('fill') === 'var(--coin-ink)').length,
        // The mark IS the icon's drawing now — full detail plus the wash.
        washed: svg.innerHTML.includes('pigWash'),
        // ⚠️ ...but the wash stops must be TOKENS, not the icon's literal
        // pinks: warm-white ink on pale pink has almost no contrast, so on
        // dark the outline stops reading. Hard-coding #FBE9E3 here is the
        // regression, and it is invisible in the light theme.
        washLiteral: /stop-color="#/.test(svg.innerHTML),
        // The ground shadow still does not come across: it is ink-coloured,
        // and on dark the ink is warm-white, so it renders as a pale smear.
        // The shadow is the widest thing in the drawing, so its absence is
        // measurable as the art's width against its height.
        detail: {
          tail: svg.querySelectorAll('path').length,
        },
      };
    });
    expect(info.buttons).toBe(0);
    expect(info.ariaHidden).toBe('true');
    expect(info.stroked).toBe(0);
    expect(info.accent).toBe(1);
    // Fixed in both projects — the coin's ground travels with it.
    expect(info.coinInk).toBe('#12100e');
    // The coin's outline plus the two strokes of the `$`.
    expect(info.coinInkPaths).toBe(3);
    expect(info.washed).toBe(true);
    expect(info.washLiteral).toBe(false);
    // Full detail: the stripped variant draws 7 paths, the icon's drawing 13+
    // (tail, eye, two nostrils, the $ as two strokes, two ticks).
    expect(info.detail.tail).toBeGreaterThan(11);
  });
});

test.describe('empty-state marks', () => {
  // The seven drawn stand-ins for the app's blank moments. They are held to
  // the same nib rules as the loader, the capture receipt and the masthead
  // pig (CLAUDE.md §3.15) — and to one more that only applies to them: they
  // never animate, because an empty state is the absence of anything
  // happening and a moving mark would claim otherwise.
  test('every mark is filled paths with one sienna accent, and none is stroked', async ({ page }) => {
    await openApp(page);
    const marks = await page.evaluate(() => {
      // Read them out of the source table rather than hunting the eight call
      // sites: a mark that is drawn but never wired in is still a mark that
      // must not carry a stroke, and this way a new subject is covered the
      // moment it is added to INK_MARKS.
      const host = document.createElement('div');
      return Object.entries(INK_MARKS).map(([name, html]) => {
        host.innerHTML = html;
        const svg = host.querySelector('svg');
        return {
          name,
          // ⚠️ The ROOT counts too. querySelectorAll searches descendants
          // only, so a stroke on the <svg> itself — inherited by every child,
          // the worst form of this regression — sails past a descendant-only
          // probe. That mistake shipped a false pass once already.
          stroked: svg.querySelectorAll('[stroke], [stroke-width]').length
            + (svg.hasAttribute('stroke') || svg.hasAttribute('stroke-width') ? 1 : 0),
          paths: svg.querySelectorAll('path').length,
          accent: [...svg.querySelectorAll('path')]
            .filter((p) => p.getAttribute('fill') === 'var(--sienna)').length,
          ariaHidden: svg.getAttribute('aria-hidden'),
          hasViewBox: svg.hasAttribute('viewBox'),
          // The pink wash is the icon's and the masthead pig's alone. A
          // literal hex here would also be a theme bug: these sit on both
          // grounds and must be drawn only in tokens.
          literalInk: /(fill|stop-color)="#/.test(svg.innerHTML),
        };
      });
    });
    expect(marks.length).toBe(7);
    for (const m of marks) {
      expect(m.stroked, `${m.name} must not be stroked`).toBe(0);
      expect(m.paths, `${m.name} should be drawn`).toBeGreaterThan(1);
      expect(m.accent, `${m.name} carries exactly one sienna path`).toBe(1);
      expect(m.ariaHidden, `${m.name} is decoration`).toBe('true');
      expect(m.hasViewBox, `${m.name} must scale`).toBe(true);
      expect(m.literalInk, `${m.name} must use tokens, not literal hex`).toBe(false);
    }
  });

  test('a link with no rows says so, instead of asking for the link again', async ({ page }) => {
    // ⚠️ This is the regression the split fixes. Both branches of the empty
    // state used to print "Open your personal link (?user=…)", so a person
    // who HAD opened their link was told to go and open it — the one thing
    // they had already done. activeUser is what separates the two.
    await openApp(page);
    const copy = await page.evaluate(() => {
      activeUser = '99999';           // a valid link whose ledger is empty
      dataStamp++;
      calculateAndRender();
      const el = document.getElementById('empty-state');
      return { text: el.innerText, marks: el.querySelectorAll('.ink-mark').length };
    });
    expect(copy.text).toMatch(/Nothing logged yet/i);
    expect(copy.text).not.toMatch(/\?user=/);
    expect(copy.marks).toBe(1);
  });

  test('a failed load offers a way out and drops the last emoji', async ({ page }) => {
    await openApp(page);
    const state = await page.evaluate(() => {
      showLoadError();
      const el = document.getElementById('main-loader');
      return {
        marks: el.querySelectorAll('.ink-mark').length,
        retry: el.querySelectorAll('button.load-retry').length,
        // The ⚠️ this replaced was the last emoji reaching the DOM. An emoji
        // is painted by the OS font, so it was also the one glyph the app's
        // theme could not colour (CLAUDE.md §3.2).
        emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u.test(el.innerText),
        // Red is reserved for expense and overspend figures. A connection
        // failure is not a money state.
        red: el.innerHTML.includes('--semantic-expense'),
      };
    });
    expect(state.marks).toBe(1);
    expect(state.retry).toBe(1);
    expect(state.emoji).toBe(false);
    expect(state.red).toBe(false);
  });

  test('the marks are still — no animation on any of them', async ({ page }) => {
    // The loader and the receipt animate because something is in flight.
    // These say "there is nothing here", and a bouncing mark over that
    // sentence reads as a spinner that never resolves.
    await openApp(page);
    const moving = await page.evaluate(() => {
      const host = document.getElementById('drill-body') || document.body;
      host.innerHTML = `<div class="drill-empty">${inkMark('box')}Nothing</div>`;
      const svg = host.querySelector('.ink-mark');
      return [svg, ...svg.querySelectorAll('*')]
        .map((el) => getComputedStyle(el).animationName)
        .filter((n) => n && n !== 'none');
    });
    expect(moving).toEqual([]);
  });
});

test.describe('PWA install shell', () => {
  // An Android install that is not a real PWA install becomes a bookmark
  // shortcut, and a shortcut is drawn with the installing browser's badge over
  // the icon. A registered service worker with a real fetch handler is the one
  // install-criteria box a static page does not tick by itself (CLAUDE.md
  // §3.11). These are file-level checks rather than a live registration: the
  // registration is deliberately gated on https:, which keeps a pass-through
  // worker from sitting between page.route and the GViz mock in this harness.
  test('index.html registers sw.js', async ({ page }) => {
    const res = await page.request.get('/index.html');
    const html = await res.text();
    expect(html).toContain("navigator.serviceWorker.register('sw.js')");
  });

  test('sw.js has a real fetch handler and caches nothing', async ({ page }) => {
    const res = await page.request.get('/sw.js');
    expect(res.status()).toBe(200);
    const js = await res.text();
    expect(js).toContain("addEventListener('fetch'");
    expect(js).toContain('respondWith(fetch(e.request))');
    // A cache without a version and an activate-time cleanup pins the user to
    // whatever index.html they installed on. If one is ever added, this check
    // is the place that has to be updated deliberately.
    expect(js).not.toMatch(/caches\s*\./);
  });

  test('manifest declares an explicit id and maskable icons', async ({ page }) => {
    const res = await page.request.get('/manifest.json');
    const m = await res.json();
    expect(m.id).toBe('./');
    expect(m.start_url).toBe('./');
    expect(m.display).toBe('standalone');
    const maskable = m.icons.filter((i) => i.purpose.includes('maskable'));
    expect(maskable.map((i) => i.sizes).sort()).toEqual(['192x192', '512x512']);
  });

  // An installed Chrome app paints Android's bottom system bar in the
  // manifest's theme_color: one fixed value, both themes, and the page's own
  // theme-color metas do not reach it. Sienna there was a sienna strip under
  // every tab. Absent, the bar follows the phone's light/dark mode (§3.11).
  test('the manifest sets no theme_color; the page sets one per theme', async ({ page }) => {
    const m = await (await page.request.get('/manifest.json')).json();
    expect(m).not.toHaveProperty('theme_color');
    await openApp(page);
    const got = await page.evaluate(() => {
      const meta = [...document.querySelectorAll('meta[name="theme-color"]')]
        .find((el) => matchMedia(el.media).matches);
      const surface = getComputedStyle(document.documentElement).getPropertyValue('--surface');
      return { meta: meta && meta.content, surface: surface.trim() };
    });
    expect(got.meta).toBe(got.surface);
  });
});

// The cumulative line's colours are baked into the canvas at render time, while
// the CSS follows the theme live. A theme flip with the app open used to leave
// the dark-theme near-white line on a light card — unreadable.
test.describe('cumulative spend line', () => {
  const lastLine = (page) => page.evaluate(() => {
    const c = (window.__charts || []).filter((ch) => ch.ctx && ch.ctx.id === 'cumulative-line').pop();
    return c && {
      line: c.config.data.datasets[0].borderColor,
      grid: c.config.options.scales.x.grid.color,
    };
  });

  test('this month is drawn in sienna', async ({ page }) => {
    await openApp(page, { view: 'trends' });
    const got = await lastLine(page);
    expect(got.line.toUpperCase()).toBe('#C2542D');
  });

  test('a theme flip with the app open repaints the chart for the new theme', async ({ page }) => {
    await openApp(page, { view: 'trends' });
    const before = await lastLine(page);
    const flipped = test.info().project.use.colorScheme === 'dark' ? 'light' : 'dark';
    await page.emulateMedia({ colorScheme: flipped });
    await expect.poll(async () => (await lastLine(page)).grid).not.toBe(before.grid);
    const after = await lastLine(page);
    expect(after.grid).toBe(flipped === 'dark' ? '#2D2D2D' : '#E9ECEF');
  });
});

// Today has no list, so nothing on it is worth scrolling to (§3.5). `skewed`
// is the taller fixture: its pace sentence wraps to two lines on a phone.
test.describe('Today is one page', () => {
  const measure = (page) => page.evaluate(() => {
    const cards = document.querySelectorAll('#today-view .card');
    return {
      overflow: document.scrollingElement.scrollHeight - innerHeight,
      gapToFab: document.querySelector('.bottom-bar').getBoundingClientRect().top
        - cards[cards.length - 1].getBoundingClientRect().bottom,
    };
  });

  for (const [width, height] of [[360, 720], [390, 799], [390, 800], [412, 850]]) {
    test(`no scroll at ${width}x${height}, and the + button covers nothing`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openApp(page, { view: 'today', fixture: 'skewed' });
      const got = await measure(page);
      expect(got.overflow).toBe(0);
      expect(got.gapToFab).toBeGreaterThanOrEqual(8);
    });
  }

  test('a phone too short for the cards can still scroll to the last one', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 600 });
    await openApp(page, { view: 'today', fixture: 'skewed' });
    expect((await measure(page)).overflow).toBeGreaterThan(0);
    await page.evaluate(() => scrollTo(0, document.scrollingElement.scrollHeight));
    expect((await measure(page)).gapToFab).toBeGreaterThanOrEqual(8);
  });

  test('the other tabs keep the full reserve under their last row', async ({ page }) => {
    await openApp(page, { view: 'today' });
    const pad = () => page.evaluate(() => getComputedStyle(document.body).paddingBottom);
    expect(await pad()).toBe('156px');
    await page.click('#tab-trends');
    expect(await pad()).toBe('172px');
    await page.click('#tab-today');
    expect(await pad()).toBe('156px');
  });
});

// ── Bottom bar: haptics and the slide (§3.3) ────────────────────────────────
// Real touches through CDP, not dispatchEvent: capture, touch-action and the
// click that does or does not follow a slide are all the browser's own doing.
// What a buzz feels like is a device question; this proves one was asked for.
test.describe('bottom bar: haptics and slide', () => {
  test.use({ hasTouch: true });

  const launch = async (page, opts = { view: 'today' }) => {
    await page.addInitScript(() => {
      window.__buzz = [];
      navigator.vibrate = (ms) => { window.__buzz.push(ms); return true; };
    });
    await openApp(page, opts);
  };
  const buzzes = (page) => page.evaluate(() => window.__buzz);
  const view = (page) => page.evaluate(() => currentView);
  const middle = async (page, sel) => {
    const b = await page.locator(sel).boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const finger = async (page) => {
    const cdp = await page.context().newCDPSession(page);
    const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    let at;
    return {
      down: (x, y) => { at = { x, y }; return send('touchStart', [at]); },
      move: async (x, y = at.y, steps = 12) => {
        const from = at;
        for (let i = 1; i <= steps; i++) {
          at = { x: from.x + (x - from.x) * i / steps, y: from.y + (y - from.y) * i / steps };
          await send('touchMove', [at]);
        }
        // Touch moves are delivered on the next frame, not when CDP answers.
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      },
      up: () => send('touchEnd', []),
      cancel: () => send('touchCancel', []),
    };
  };
  const sliderOffBy = (page, tab) => page.evaluate((id) => {
    const mid = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
    return Math.abs(mid(document.getElementById('nav-slider')) - mid(document.getElementById(id)));
  }, `tab-${tab}`);
  const settledOn = async (page, tab) => {
    await expect.poll(() => view(page)).toBe(tab);
    await expect(page.locator(`#tab-${tab}`)).toHaveClass(/active/);
    await expect(page.locator(`#${tab}-view`)).toBeVisible();
    await expect.poll(() => sliderOffBy(page, tab)).toBeLessThan(0.5);
  };

  test('launch is silent; each tab tap and the + buzz exactly once', async ({ page }) => {
    await launch(page, {});
    expect(await buzzes(page)).toEqual([]);
    for (const [i, tab] of ['logs', 'trends', 'today'].entries()) {
      await page.tap(`#tab-${tab}`);
      await settledOn(page, tab);
      expect(await buzzes(page)).toEqual(Array(i + 1).fill(15));
    }
    await page.tap('#global-action-fab');
    await expect(page.locator('#capture-overlay')).toHaveClass(/open/);
    expect(await buzzes(page)).toEqual([15, 15, 15, 25]);
  });

  test('a phone with no vibration, or one that refuses it, still works', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => { delete Navigator.prototype.vibrate; });
    await openApp(page);
    expect(await page.evaluate(() => 'vibrate' in navigator)).toBe(false);
    await page.tap('#tab-logs');
    await settledOn(page, 'logs');
    await page.evaluate(() => { navigator.vibrate = () => { throw new Error('refused'); }; });
    await page.tap('#tab-trends');
    await settledOn(page, 'trends');
    await page.tap('#global-action-fab');
    await expect(page.locator('#capture-overlay')).toHaveClass(/open/);
    expect(errors).toEqual([]);
  });

  test('a slide changes page live, one tick per tab, there and back', async ({ page }) => {
    await launch(page);
    const [today, logs, trends] = [await middle(page, '#tab-today'), await middle(page, '#tab-logs'), await middle(page, '#tab-trends')];
    const f = await finger(page);
    const width = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

    await f.down(today.x, today.y);
    // Drifts 60px up on the way: a slide is horizontal travel, wherever it goes.
    await f.move(logs.x, today.y - 60);
    expect(await view(page)).toBe('logs');
    await expect(page.locator('#logs-view')).toBeVisible();
    expect(await buzzes(page)).toEqual([15]);
    expect(await width()).toBeLessThanOrEqual(0);
    await f.move(trends.x + 200);          // off the end: clamped, still Trends
    expect(await buzzes(page)).toEqual([15, 15]);
    expect(await sliderOffBy(page, 'trends')).toBeLessThan(0.5);
    expect(await width()).toBeLessThanOrEqual(0);
    await f.up();
    await settledOn(page, 'trends');

    await f.down(trends.x, trends.y);
    await f.move(today.x);
    await f.up();
    await settledOn(page, 'today');
    expect(await buzzes(page)).toEqual([15, 15, 15, 15]);
  });

  test('the slider is under the finger, and springs home on release', async ({ page }) => {
    await launch(page);
    const [today, logs] = [await middle(page, '#tab-today'), await middle(page, '#tab-logs')];
    const f = await finger(page);
    await f.down(today.x, today.y);
    await f.move(today.x + 20);
    await page.waitForTimeout(300);        // past the catch-up glide (250ms)
    // One move, read in the same task: a transition here would trail.
    await page.evaluate(() => {
      document.querySelector('.floating-nav').addEventListener('pointermove', (e) => {
        const r = document.getElementById('nav-slider').getBoundingClientRect();
        window.__lag = Math.abs(r.left + r.width / 2 - e.clientX);
      }, { once: true });
    });
    await f.move(today.x + 40, today.y, 1);
    expect(await page.evaluate(() => window.__lag)).toBeLessThan(1);
    expect(await view(page)).toBe('today'); // 40 of ~46px: not over the line yet
    await f.up();
    await settledOn(page, 'today');

    // Dithering on the boundary must not flap: 4px either side is no change.
    const line = (today.x + logs.x) / 2;
    await f.down(today.x, today.y);
    for (const dx of [-4, 4, -4, 4, -4, 4]) await f.move(line + dx, today.y, 2);
    expect(await buzzes(page)).toEqual([]);
    await f.up();
    await settledOn(page, 'today');
  });

  test('a slide begun on another tab picks that tab up without a jump', async ({ page }) => {
    await launch(page);
    const trends = await middle(page, '#tab-trends');
    const f = await finger(page);
    await page.evaluate(() => {
      window.__first = null;
      document.querySelector('.floating-nav').addEventListener('pointermove', () => {
        const el = document.getElementById('nav-slider');
        if (window.__first === null && el.classList.contains('sliding')) window.__first = el.getBoundingClientRect().left;
      });
    });
    const rest = await page.evaluate(() => document.getElementById('nav-slider').getBoundingClientRect().left);
    await f.down(trends.x, trends.y);
    await f.move(trends.x - 10);
    expect(await view(page)).toBe('trends');
    expect(await buzzes(page)).toEqual([15]);
    // With motion on it leaves from where it stood; reduced motion goes straight there.
    const jump = Math.abs(await page.evaluate(() => window.__first) - rest);
    if (test.info().project.use.reducedMotion === 'reduce') expect(jump).toBeGreaterThan(150);
    else expect(jump).toBeLessThan(5);
    await f.up();
    await settledOn(page, 'trends');
  });

  test('a wobble is a tap, and a slide never swallows the next one', async ({ page }) => {
    await launch(page);
    const [today, logs, trends] = [await middle(page, '#tab-today'), await middle(page, '#tab-logs'), await middle(page, '#tab-trends')];
    const f = await finger(page);
    await f.down(logs.x, logs.y);
    await f.move(logs.x + 4, logs.y + 2, 2);
    await f.up();
    await settledOn(page, 'logs');
    expect(await buzzes(page)).toEqual([15]);

    // Past our slop, short of the browser's own: a slide AND a click follow.
    await f.down(trends.x, trends.y);
    await f.move(trends.x - 9, trends.y, 3);
    await f.up();
    await settledOn(page, 'trends');
    expect(await buzzes(page)).toEqual([15, 15]);

    // A long slide has no click, so its eat-flag is still up for the next tap.
    // The tap comes at once: Chrome drops one that lands inside a fling (~200ms).
    await f.down(trends.x, trends.y);
    await f.move(logs.x);
    await f.up();
    await page.tap('#tab-today');
    await settledOn(page, 'today');
    expect(await buzzes(page)).toEqual([15, 15, 15, 15]);

    // Nor the next key press, which has no pointerdown to clear it.
    await f.down(today.x, today.y);
    await f.move(logs.x);
    await f.up();
    await page.focus('#tab-trends');
    await page.keyboard.press('Enter');
    await settledOn(page, 'trends');
  });

  test('a slide that sets off upwards is still a slide, and the page stays put', async ({ page }) => {
    await launch(page, { view: 'trends' }); // tall enough to scroll, if the bar let it
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(120);
    const [logs, trends] = [await middle(page, '#tab-logs'), await middle(page, '#tab-trends')];
    const f = await finger(page);
    await f.down(trends.x, trends.y);
    await f.move(trends.x, trends.y - 60);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await f.move(logs.x);
    expect(await view(page)).toBe('logs');
    await f.up();
    await settledOn(page, 'logs');
    expect(await buzzes(page)).toEqual([15]);
  });

  test('a cancelled slide settles where it was', async ({ page }) => {
    await launch(page);
    const [today, logs] = [await middle(page, '#tab-today'), await middle(page, '#tab-logs')];
    const f = await finger(page);
    await f.down(today.x, today.y);
    await f.move(logs.x - 20);
    await f.cancel();
    await settledOn(page, 'logs');
    await expect(page.locator('#nav-slider')).not.toHaveClass(/sliding/);
  });

  test('a mouse click that wobbles is a click; a mouse slide eats its own', async ({ page }) => {
    await launch(page);
    const [today, logs, trends] = [await middle(page, '#tab-today'), await middle(page, '#tab-logs'), await middle(page, '#tab-trends')];
    // A mouse reports the 4px that Chrome withholds from a touch.
    await page.mouse.move(logs.x, logs.y);
    await page.mouse.down();
    await page.mouse.move(logs.x + 4, logs.y, { steps: 2 });
    await expect(page.locator('#nav-slider')).not.toHaveClass(/sliding/);
    await page.mouse.up();
    await settledOn(page, 'logs');
    await page.click('#tab-today');
    await settledOn(page, 'today');
    expect(await buzzes(page)).toEqual([15, 15]);

    await page.mouse.move(today.x, today.y);
    await page.mouse.down();
    await page.mouse.move(trends.x, trends.y, { steps: 12 });
    await page.mouse.up();
    await settledOn(page, 'trends');
    expect(await buzzes(page)).toEqual([15, 15, 15, 15]);

    // The secondary button is not a finger.
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(today.x, today.y, { steps: 6 });
    await page.mouse.up({ button: 'right' });
    expect(await view(page)).toBe('trends');

    // Pressed, then let go off the bar before a slide began: hovering back is not one.
    await page.mouse.move(logs.x, logs.y + 25);
    await page.mouse.down();
    await page.mouse.move(logs.x, logs.y + 60);
    await page.mouse.up();
    await page.mouse.move(today.x, today.y, { steps: 6 });
    await settledOn(page, 'trends');
    expect(await buzzes(page)).toEqual([15, 15, 15, 15]);
  });
});

test.describe('private ledger (2026-10-31)', () => {
  // The Sheet is RESTRICTED; the page holds no secret and reads only through
  // Apps Script with the user's own token. These are the floor under that.

  test('the page source carries no sheet id and no shared key', async ({ page }) => {
    await openApp(page);
    const html = await page.evaluate(async () => (await fetch('/index.html')).text());
    expect(html).not.toContain('19_C3gFl');
    expect(html).not.toContain('docs.google.com/spreadsheets');
    expect(html).not.toMatch(/['"]8891['"]/);
  });

  test('the token leaves the address bar, and every POST carries it', async ({ page }) => {
    const posts = [];
    const sheetHits = [];
    page.on('request', (r) => {
      if (r.url().includes('script.google.com')) posts.push(JSON.parse(r.postData() || '{}'));
      if (r.url().includes('docs.google.com')) sheetHits.push(r.url());
    });
    await openApp(page);
    expect(page.url()).not.toContain('t=');
    expect(page.url()).toContain(`user=${USER}`);
    expect(await page.evaluate((u) => localStorage.getItem('alfred_token:' + u), USER)).toBe(TOKEN);
    expect(posts.map((p) => p.sheet)).toEqual(['ledger', 'recurring']);
    for (const p of posts) expect(p).toMatchObject({ action: 'read', user: USER, token: TOKEN });
    expect(posts.some((p) => 'key' in p)).toBe(false);
    expect(sheetHits).toEqual([]);
  });

  test('a refused link reads as out of date, not as a broken load', async ({ page }) => {
    await openApp(page);
    await page.route('**/script.google.com/**', (route) =>
      route.fulfill({ contentType: 'application/json', body: '{"error":"unauthorized"}' }));
    await page.evaluate(() => retryLoad());
    await page.waitForFunction(() => document.getElementById('main-loader').style.display === 'none');
    const el = page.locator('#empty-state');
    await expect(el).toBeVisible();
    await expect(el).toContainText('Link out of date');
    await expect(page.locator('#today-hero')).toBeHidden();
  });

  test('a link for another user does not borrow the stored token', async ({ page }) => {
    await openApp(page);
    const posts = [];
    page.on('request', (r) => { if (r.url().includes('script.google.com')) posts.push(r.postData()); });
    await page.goto('/index.html?user=99999');
    await page.waitForFunction(() => document.getElementById('main-loader').style.display === 'none');
    await expect(page.locator('#empty-state')).toContainText('Link out of date');
    expect(posts).toEqual([]); // nothing sent without a token of its own

    // The tokenless link displaced nobody: the plain launch (start_url, no
    // params) still serves the original user with their own token.
    expect(await page.evaluate(() => localStorage.getItem('alfred_user'))).toBe(USER);
    await page.goto('/index.html');
    await page.waitForFunction(() => document.getElementById('main-loader').style.display === 'none');
    const plain = posts.map((b) => JSON.parse(b || '{}'));
    expect(plain.length).toBeGreaterThan(0);
    for (const b of plain) expect(b).toMatchObject({ user: USER, token: TOKEN });
    await expect(page.locator('#empty-state')).not.toContainText('Link out of date');
  });

  test('a transport miss on the ledger read retries once and loads', async ({ page }) => {
    // The 302 echo can land on doGet's health line (CLAUDE.md §3.8). The first
    // ledger read gets that string; the retry gets real rows.
    await page.addInitScript(() => {
      const real = window.fetch; let missed = false; window.__reads = 0;
      window.fetch = async (url, init) => {
        if (String(url).includes('script.google.com') && init && /"sheet":"ledger"/.test(init.body)) {
          window.__reads++;
          if (!missed) { missed = true; return new Response('Project Alfred Apps Script is running.', { status: 200 }); }
        }
        return real(url, init);
      };
    });
    await openApp(page, { view: 'logs' });
    await expect(page.locator('.load-error')).toHaveCount(0);
    await expect(page.locator('.week-row').first()).toBeVisible();
    expect(await page.evaluate(() => window.__reads)).toBe(2);
  });

  test('a refused write says the link is out of date; other toasts are untouched', async ({ page }) => {
    await openApp(page, { view: 'logs' });
    await page.route('**/script.google.com/**', (route) =>
      route.fulfill({ contentType: 'application/json', body: '{"error":"unauthorized"}' }));
    await page.evaluate(async () => {
      try { await postWrite({ action: 'delete', uid: 'x' }); } catch (e) { writeFailToast(e, 'fallback'); }
    });
    await expect(page.locator('#toast')).toContainText('Your link is out of date');
    // A later success message is shown as written, not reworded.
    await page.evaluate(() => showToast('Added 2 recurring entries'));
    await expect(page.locator('#toast')).toHaveText('Added 2 recurring entries');
    expect(await page.evaluate(() => recurErrorText(new Error('unauthorized'), 'save'))).toContain('out of date');
  });
});

// Launch paints the saved ledger first and refreshes behind it (CLAUDE.md
// §3.16). The sheet takes seconds to answer; the screen must not wait for it.
test.describe('fast launch', () => {
  const READ = '**/script.google.com/**';
  const saved = (page) => page.evaluate((u) => localStorage.getItem('alfred_ledger:' + u), USER);
  const hero = (page) => page.locator('#hero-amount').textContent();
  const answer = (route, change) => {
    // The fixture's rows, optionally changed, through the shared mock.
    return fulfillScript({ request: () => route.request(), fulfill: (r) => {
      const body = JSON.parse(r.body);
      if (change && body.rows && body.rows.length) change(body.rows);
      return route.fulfill({ ...r, body: JSON.stringify(body) });
    } });
  };

  test('a second launch shows the real figures while the sheet is still silent', async ({ page }) => {
    await openApp(page);
    await page.waitForTimeout(1300); // let the first launch finish counting up
    const first = await hero(page);
    await page.route(READ, () => { /* never answered */ });
    await page.goto('/index.html');
    await expect(page.locator('#hero-amount')).toBeVisible({ timeout: 2000 });
    await expect(page.locator('#main-loader')).toBeHidden();
    expect(await hero(page)).toBe(first); // printed whole, not counting from zero
  });

  test('a changed sheet replaces the saved figures, and is saved in turn', async ({ page }) => {
    await openApp(page);
    const before = +(await page.locator('#today-tiles .expense-block .tile-val').getAttribute('data-val'));
    await page.route(READ, (route) => answer(route, (rows) => {
      rows.push(['2026-08-18', 777, 'Other', 'From another phone', 'web', 'Expense', 'other-phone-1', USER]);
    }));
    await page.goto('/index.html');
    await expect.poll(() => page.evaluate(() => allRows.some((r) => r.UID === 'other-phone-1'))).toBe(true);
    const total = page.locator('#today-tiles .expense-block .tile-val');
    await expect.poll(async () => +(await total.textContent()).replace(/[^0-9.]/g, '')).toBeCloseTo(before + 777, 2);
    expect(await saved(page)).toContain('other-phone-1');
  });

  test('an unchanged sheet does not repaint the screen', async ({ page }) => {
    await openApp(page);
    await page.goto('/index.html');
    await page.waitForFunction(() => _recurringLoaded === true);
    expect(await page.evaluate(() => dataStamp)).toBe(1);
  });

  test('an entry added before the sheet answers survives the answer', async ({ page }) => {
    await openApp(page);
    let release; const held = new Promise((r) => { release = r; });
    await page.route(READ, async (route) => {
      if ((route.request().postData() || '').includes('"read"')) await held;
      return answer(route);
    });
    await page.goto('/index.html');
    await expect(page.locator('#hero-amount')).toBeVisible();
    await page.evaluate((u) => {
      const row = { Date: '2026-08-19', Amount: 12, Category: 'Other', Description: 'early bird', Source: 'web', Type: 'Expense', UID: 'early-1', User: u };
      allRows.push(row); pendingWrites.set('early-1', { type: 'add', row }); applyLocalRender();
    }, USER);
    release();
    await page.waitForFunction(() => _recurringLoaded === true);
    expect(await page.evaluate(() => allRows.some((r) => r.UID === 'early-1'))).toBe(true);
    expect(await saved(page)).not.toContain('early-1'); // server rows only
  });

  test('an older read that lands late is ignored', async ({ page }) => {
    await openApp(page);
    const res = await page.evaluate(async () => {
      const real = readSheet; const waits = [];
      readSheet = () => new Promise((r) => waits.push(r)); // eslint-disable-line no-global-assign
      const older = fetchServerRows(), newer = fetchServerRows();
      waits[1]([['2026-08-01', 5, 'Other', 'new', 'web', 'Expense', 'n', activeUser]]);
      const b = await newer;
      waits[0]([]);
      const a = await older;
      readSheet = real; // eslint-disable-line no-global-assign
      return { a, b: b.length, kept: localStorage.getItem('alfred_ledger:' + activeUser).includes('"n"') };
    });
    expect(res).toEqual({ a: null, b: 1, kept: true });
  });

  test('a failed refresh keeps the figures and says they are old', async ({ page }) => {
    await openApp(page);
    await page.route(READ, (route) => route.abort());
    await page.goto('/index.html');
    await expect(page.locator('#toast')).toContainText('from your last visit');
    await expect(page.locator('#hero-amount')).toBeVisible();
    await expect(page.locator('.load-error')).toHaveCount(0);
  });

  test('a refused token wipes the saved ledger and hides the figures', async ({ page }) => {
    await openApp(page);
    expect(await saved(page)).toBeTruthy();
    await page.route(READ, (route) => route.fulfill({ contentType: 'application/json', body: '{"error":"unauthorized"}' }));
    await page.goto('/index.html');
    await expect(page.locator('#empty-state')).toContainText('Link out of date');
    await expect(page.locator('#today-hero')).toBeHidden();
    expect(await saved(page)).toBeNull();
  });

  test('another user without a token never sees the saved ledger', async ({ page }) => {
    await openApp(page);
    await page.evaluate((u) => localStorage.setItem('alfred_ledger:99999', localStorage.getItem('alfred_ledger:' + u)), USER);
    await page.goto('/index.html?user=99999');
    await expect(page.locator('#empty-state')).toContainText('Link out of date');
    await expect(page.locator('#today-hero')).toBeHidden();
    // The end state above also follows from the empty read, so ask the gate itself.
    expect(await page.evaluate(() => readSavedLedger())).toEqual([]);
  });

  test('nothing but the core script blocks first paint, and late charts still draw', async ({ page }) => {
    const html = await (await page.request.get('/index.html')).text();
    const head = html.slice(0, html.indexOf('</head>'));
    expect(head.match(/<script[^>]*\ssrc="[^"]*"/g)).toEqual(['<script src="lib/alfred-core.js"']);
    expect(head).not.toMatch(/<link[^>]*rel="stylesheet"/);

    await openApp(page);
    let release; const held = new Promise((r) => { release = r; });
    await page.route('**/cdnjs.cloudflare.com/**', async (route) => { await held; return route.fallback(); });
    await page.goto('/index.html');
    await expect(page.locator('#hero-amount')).toBeVisible();
    await page.evaluate(() => { switchView('trends'); applyViewMonth(2026, 5); applyViewMonth(2026, 7); });
    await expect(page.locator('#category-breakdown .cat-row').first()).toBeVisible();
    expect(await page.evaluate(() => window.Chart)).toBeUndefined();
    release();
    // One donut and one line: the two renders that were replaced draw nothing.
    await expect.poll(() => page.evaluate(() => (window.__charts || []).map((c) => c.config.type).sort())).toEqual(['doughnut', 'line']);
  });
});
