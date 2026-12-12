/**
 * Project Alfred — Apps Script backend (attached to the Project_Alfred Sheet).
 *
 * THIS FILE IS THE IN-REPO SOURCE OF TRUTH for the Web App deployed at the
 * URL in index.html's APPS_SCRIPT_URL. To ship changes: paste into the Sheet's
 * script editor (Extensions → Apps Script), then Deploy → Manage deployments →
 * Edit → new version. NEVER create a new deployment — that changes the URL.
 *
 * ⚠️ FIRST SYNC: the add/edit/delete/backfill handlers below were
 * reconstructed from documented behavior — diff them against your live script
 * before replacing it, and keep the live version where they differ.
 *
 * Script Properties required (File → Project Settings → Script Properties):
 *   OPENAI_API_KEY   — for the parse + insights actions
 *   ALLOWED_USERS    — comma-separated chat_ids; empty/absent disables the
 *                      allow-list for parse only
 *   USER_TOKENS      — JSON {"<user>":"<token>"}. Written by issueUserLinks();
 *                      never edit by hand unless revoking a token.
 *
 * ⚠️ PRIVACY MODEL (2026-10-31). The Sheet is shared RESTRICTED — nothing reads
 * it but this script. Every request carries {user, token}; authUser() checks
 * the pair against USER_TOKENS, and every action is scoped to that user:
 * reads return only their rows, writes stamp their id, and edit/delete refuse
 * a row they do not own. The page source holds no secret at all — the token
 * lives in each person's own link (?user=…&t=…) and their device's storage.
 *
 * Actions routed by doPost (all POSTed as text/plain JSON with user + token):
 *   read                           — {sheet:'ledger'|'recurring'} → {rows:[[...]]}
 *                                    the caller's rows only
 *   add / edit / delete            — sheet writes (existing dashboard paths)
 *   parse                          — {user, text | image_b64[, mime][, caption]}
 *                                    → {transactions:[...], dropped, note?}
 *                                    LLM-extract only; NEVER writes the sheet.
 *   insights                       — {facts:[...], month} → {narrative}
 *                                    (LLM phrasing of computed facts)
 */

// ── Config ───────────────────────────────────────────────────────────────────

var SHEET_NAME = 'Sheet1';
// Recurring-series definitions (Phase G). Separate tab so Sheet1 stays purely
// the ledger; created on demand by getRecurringSheet().
var RECURRING_SHEET_NAME = 'Recurring';

var OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
var OPENAI_MODEL = 'gpt-5.6-luna';
// gpt-5.6 is a reasoning model. Reasoning tokens are billed against the output
// budget, so at the default effort ('medium') the 160-token insights call would
// spend its whole allowance thinking and return empty content. 'none' makes it
// behave like the 4o-mini it replaces: no reasoning spend, no added latency
// against the capture flow's 25s client timeout.
var OPENAI_REASONING_EFFORT = 'none';

var EXPENSE_CATEGORIES = ['Food & Dining', 'Transport', 'Bills & Utilities', 'Shopping & Groceries',
                          'Subscriptions', 'Entertainment', 'Other'];
var INCOME_CATEGORIES = ['Salary', 'Freelance', 'Bonus', 'Investment',
                         'Side Income', 'Reimbursement', 'Other Income'];

// Validation knobs (shared semantics with the companion Telegram bot in the
// project-alfred repo - keep the two implementations behaviourally aligned)
var MAX_TRANSACTIONS = 31;      // covers "every day this month"
var MAX_AMOUNT = 1000000;       // RM: above this is almost certainly a parse error
var MAX_TEXT_CHARS = 1000;      // parse input caps — a leaked link should not
var MAX_IMAGE_B64_CHARS = 5000000; // be able to feed novels to the model

var TIMEZONE = 'Asia/Kuala_Lumpur';

// ── Prompts (ported verbatim from project_alfred_bot.py) ─────────────────────

var EXTRACT_PROMPT = 'You are a personal finance assistant for a Malaysian user.\n' +
'The user will send a text message or photo describing one or more purchases,\n' +
'expenses, or income received.\n' +
'\n' +
'Your job is to classify each transaction as either Expense or Income, then\n' +
'extract fields for EACH transaction, and return a JSON ARRAY — even if there\n' +
'is only one transaction. Never return a bare object.\n' +
'\n' +
'INCOME signals — classify as Income if the message contains words like:\n' +
'  income, salary, gaji, received, terima, bonus, commission, freelance,\n' +
'  side income, payment received, topup own, angpau, refund, reimbursement,\n' +
'  claim, dividend, rental, sold, payout, transfer in\n' +
'  OR if the amount is clearly money coming IN to the user.\n' +
'\n' +
'EXPENSE signals — classify as Expense for everything else (purchases, bills, food, transport, etc.)\n' +
'\n' +
'For EXPENSE, pick category from: ' + JSON.stringify(EXPENSE_CATEGORIES) + '\n' +
'For INCOME, pick category from: ' + JSON.stringify(INCOME_CATEGORIES) + '\n' +
'\n' +
'Recurring bills/memberships (e.g. "netflix RM17", "spotify RM15", "gym RM120") ->\n' +
'category "Subscriptions" — prefer this over Entertainment or Bills & Utilities.\n' +
'\n' +
'Extract these fields for each transaction:\n' +
'- type: "Expense" or "Income"\n' +
'- amount: numeric only, in MYR (e.g. 45.00)\n' +
'- category: one category from the appropriate list above\n' +
'- description: short 2-5 word label (e.g. "Salary June 2026" or "Lunch Village Park")\n' +
'- date: YYYY-MM-DD format\n' +
'\n' +
'HANDLING MULTIPLE TRANSACTIONS:\n' +
'- If the message lists several distinct purchases (e.g. "lunch RM15, grab RM9, coffee RM6"),\n' +
'  return one array element per purchase, each with its own amount/category/description.\n' +
'- If the message describes a REPEATED transaction across several days\n' +
'  (e.g. "coffee RM3 for the last 3 days", "parking RM5 every day this week so far"),\n' +
'  return one array element PER DAY, same amount/category/description, with the\n' +
'  correct date for each day. Count backwards from today inclusive of today\n' +
'  unless the user implies otherwise.\n' +
'- If the message gives a quantity multiplier (e.g. "3 coffees at RM6 each",\n' +
'  "bought 2 tickets RM25 each"), return a SINGLE array element with amount =\n' +
'  quantity × unit price (e.g. 18.00, 50.00) — do not split into multiple rows.\n' +
'\n' +
'HANDLING DATES:\n' +
'- Resolve relative dates using the "Today is <date>" context given below.\n' +
'- "today" -> today\'s date. "yesterday" -> today minus 1 day.\n' +
'- "last Monday", "last Friday" etc -> the most recent past occurrence of that weekday.\n' +
'- "N days ago" -> today minus N days.\n' +
'- If no date/time reference is given at all, use today\'s date.\n' +
'\n' +
'HANDLING BILL-SPLITS:\n' +
'- If the user indicates only part of a total is theirs (e.g. "dinner RM60,\n' +
'  my portion is 50%", "split 3 ways, my share", "RM90 split with my brother"),\n' +
'  calculate the user\'s actual share and set `amount` to that share only\n' +
'  (e.g. RM60 at 50% -> 30.00; RM90 split 2 ways -> 45.00).\n' +
'- Mention the split in the description briefly if natural (e.g. "Dinner (split 50%)").\n' +
'- If a split is implied but the ratio is unclear, assume an even split among\n' +
'  the stated number of people.\n' +
'\n' +
'HANDLING CURRENCY PHRASING:\n' +
'- Normalize "15 bucks", "rm15", "RM 15", "MYR15", "15rm" all to amount: 15.00.\n' +
'  Always output amount as a plain number, never with currency symbols.\n' +
'\n' +
'Reply ONLY with a valid JSON array, no markdown, no explanation. Examples:\n' +
'\n' +
'Single: [{"type": "Expense", "amount": 45.00, "category": "Food & Dining", "description": "Lunch Village Park", "date": "2026-06-13"}]\n' +
'\n' +
'Multi-entry: [{"type": "Expense", "amount": 15.00, "category": "Food & Dining", "description": "Lunch", "date": "2026-06-13"}, {"type": "Expense", "amount": 9.00, "category": "Transport", "description": "Grab ride", "date": "2026-06-13"}]\n' +
'\n' +
'Multi-day: [{"type": "Expense", "amount": 3.00, "category": "Food & Dining", "description": "Coffee", "date": "2026-06-11"}, {"type": "Expense", "amount": 3.00, "category": "Food & Dining", "description": "Coffee", "date": "2026-06-12"}, {"type": "Expense", "amount": 3.00, "category": "Food & Dining", "description": "Coffee", "date": "2026-06-13"}]\n' +
'\n' +
'Split: [{"type": "Expense", "amount": 30.00, "category": "Food & Dining", "description": "Dinner (split 50%)", "date": "2026-06-13"}]\n' +
'\n' +
'If the message is a question or summary request (not a new transaction), reply with a\n' +
'single-element array containing a query object:\n' +
'[{"query": true, "message": "your helpful reply here"}]\n';

// Photo-only rider on EXTRACT_PROMPT. A receipt is ONE purchase, but the base
// prompt's multi-transaction rule reads a list of line items as a list of
// transactions — so a photo came back split by item when the total was wanted.
// Kept separate from EXTRACT_PROMPT so the TEXT path's multi-entry behaviour
// ("lunch RM15, grab RM9") is untouched: only handleParse's image branch
// appends this.
var RECEIPT_PROMPT = '\n\nRECEIPT PHOTOS — ONE RECEIPT IS ONE TRANSACTION:\n' +
'- A receipt photo is a SINGLE purchase. Return ONE array element whose amount is the\n' +
'  receipt GRAND TOTAL — the amount actually paid, after tax, service charge, rounding\n' +
'  and any discount. NEVER return one element per line item.\n' +
'- Ignore item prices, quantities, subtotals, tax lines, cash tendered and change given.\n' +
'  If both a total and a rounded/cash total appear, use the final amount paid.\n' +
'- description: the merchant or shop name (e.g. "Village Park", "99 Speedmart"). If the\n' +
'  name is unreadable, use a short label for what was bought.\n' +
'- category: ONE category for the whole receipt, chosen from what it is mostly made of.\n' +
'- date: the date printed on the receipt; if none is readable, use today.\n' +
'- Return more than one element ONLY if the photo shows SEVERAL SEPARATE receipts (one\n' +
'  element per receipt), or if the caption asks for a split (e.g. "split by item",\n' +
'  "list each item separately"). A caption naming a share still applies the bill-split\n' +
'  rule above to the grand total.\n';

var INSIGHTS_PROMPT = 'You are a calm, precise personal-finance analyst writing a short "what I noticed" note for a Malaysian user\'s spending dashboard.\n' +
'\n' +
'You are given a JSON list of already-computed factual observations about their spending. Rewrite them into one flowing note.\n' +
'\n' +
'STRICT RULES:\n' +
'- Use ONLY the numbers and facts provided. Never invent, estimate, infer, or do any arithmetic on them. Every amount must appear exactly as given (e.g. "RM 445.00").\n' +
'- Understated, numbers-first, private-butler tone. No exclamation marks, no hype, no emoji, no advice, no greeting.\n' +
'- Keep EVERY observation you are given. Do not merge two into one, and do not drop any — each one describes a different chart on the page, and a missing one leaves a chart unexplained.\n' +
'- 3-4 sentences, roughly 60 words or fewer. Lead with the most significant observation.\n' +
'- Reply with ONLY the note text — no markdown, no preamble, no quotes.\n';

// ── Entry points ─────────────────────────────────────────────────────────────

function doGet() {
  return ContentService.createTextOutput('Project Alfred Apps Script is running.')
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonOut({ error: 'bad request' });
  }
  // Every action, reads included, needs a valid user + token pair. The
  // authenticated id REPLACES whatever user the body claimed, so no handler
  // below can be talked into acting for someone else.
  var user = authUser(data);
  if (!user) return jsonOut({ error: 'unauthorized' });
  data.user = user;

  try {
    switch (data.action) {
      case 'read':             return jsonOut(handleRead(data));
      case 'add':              return jsonOut(handleAdd(data));
      case 'edit':             return jsonOut(handleEdit(data));
      case 'delete':           return jsonOut(handleDelete(data));
      case 'recurring':        return jsonOut(handleRecurring(data));
      case 'parse':            return jsonOut(handleParse(data));
      case 'insights':         return jsonOut(handleInsights(data));
      default:                 return jsonOut({ error: 'unknown action' });
    }
  } catch (err) {
    return jsonOut({ error: String(err).slice(0, 200) });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── Auth ─────────────────────────────────────────────────────────────────────

function getUserTokens() {
  var raw = PropertiesService.getScriptProperties().getProperty('USER_TOKENS') || '{}';
  try { return JSON.parse(raw) || {}; } catch (err) { return {}; }
}

// Returns the caller's user id when {user, token} match USER_TOKENS, else null.
function authUser(data) {
  var user = String(data.user || '').trim();
  var token = String(data.token || '').trim();
  if (!user || !token) return null;
  var expected = getUserTokens()[user];
  return (expected && sameString(String(expected), token)) ? user : null;
}

// Constant-time string compare, so a token cannot be guessed prefix by prefix.
function sameString(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function newToken() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

// RUN THIS BY HAND from the editor (select it, press Run, open the log).
// Gives every id in ALLOWED_USERS a token if it has none, then logs one private
// link per user. Existing tokens are kept, so running it again re-prints the
// same links. To revoke someone, delete their entry from USER_TOKENS.
function issueUserLinks() {
  var raw = PropertiesService.getScriptProperties().getProperty('ALLOWED_USERS') || '';
  var users = raw.split(',').map(function (s) { return s.trim(); }).filter(String);
  if (!users.length) throw new Error('Set ALLOWED_USERS first (comma-separated user ids).');
  var tokens = getUserTokens();
  users.forEach(function (u) { if (!tokens[u]) tokens[u] = newToken(); });
  PropertiesService.getScriptProperties().setProperty('USER_TOKENS', JSON.stringify(tokens));
  users.forEach(function (u) {
    Logger.log(u + '  →  https://timothycjin-cyber.github.io/Alfred/?user=' +
               encodeURIComponent(u) + '&t=' + tokens[u]);
  });
}

// ── Read (the only way the dashboard sees the Sheet) ─────────────────────────

// Dates come back as yyyy-MM-dd in the SPREADSHEET's own zone, so a row reads
// the same day it shows in the Sheet. Text dates lose a leading apostrophe.
function cellOut(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  if (typeof v === 'string') return v.replace(/^'/, '');
  return v;
}

// {sheet:'ledger'} → Sheet1 rows (8 cols) whose User (col H) is the caller.
// {sheet:'recurring'} → Recurring rows (11 cols) whose User (col B) is the caller.
// A missing Recurring tab is "no series", never an error.
function handleRead(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone();
  var recurring = data.sheet === 'recurring';
  var sheet = ss.getSheetByName(recurring ? RECURRING_SHEET_NAME : SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return { rows: [] };
  var width = recurring ? RECURRING_HEADERS.length : 8;
  var userCol = recurring ? 1 : 7;
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, width).getValues();
  var rows = [];
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][userCol]).trim() !== data.user) continue;
    rows.push(values[i].map(function (v) { return cellOut(v, tz); }));
  }
  return { rows: rows };
}

// True when the 1-based row's owner column holds the caller's id.
function ownsRow(sheet, row, userCol, user) {
  return String(sheet.getRange(row, userCol).getValue()).trim() === user;
}

// ── Sheet write handlers (existing dashboard paths) ──────────────────────────

function getSheet() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
}

function generateUID() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// UID lives in column G (7). Returns the 1-based row index, or -1.
function findRowByUID(uid) {
  if (!uid) return -1;
  var values = getSheet().getRange(1, 7, getSheet().getLastRow(), 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === String(uid).trim()) return i + 1;
  }
  return -1;
}

function handleAdd(data) {
  // Columns: Date | Amount (MYR) | Category | Description | Source | Type | UID | User
  // Honor a client-supplied UID when present (optimistic-save reconcile matches
  // on it); fall back to a server UID for older clients. Backward-compatible.
  var uid = (data.uid && String(data.uid).trim()) ? String(data.uid).trim() : generateUID();

  // Idempotency guard (Phase G). Recurring occurrences carry a *derived* UID
  // (rc-<seriesId>-<YYYYMMDD>) that two devices compute identically, so the
  // sheet has to be the arbiter — the client's own "already in allRows?" check
  // can't see a row another device wrote since its last read. Normal adds are
  // unaffected: a clientUID() collision isn't a real possibility.
  if (data.uid && findRowByUID(uid) !== -1) {
    return { success: true, uid: uid, duplicate: true };
  }

  getSheet().appendRow([
    data.date,
    Number(data.amount),
    data.category,
    data.description,
    data.source || 'dashboard',
    data.type,
    uid,
    String(data.user || '')
  ]);
  return { success: true, uid: uid };
}

function handleEdit(data) {
  var row = findRowByUID(data.uid);
  if (row === -1) return { error: 'row not found' };
  var sheet = getSheet();
  if (!ownsRow(sheet, row, 8, data.user)) return { error: 'row not found' };
  sheet.getRange(row, 1).setValue(data.date);
  sheet.getRange(row, 2).setValue(Number(data.amount));
  sheet.getRange(row, 3).setValue(data.category);
  sheet.getRange(row, 4).setValue(data.description);
  sheet.getRange(row, 6).setValue(data.type);
  sheet.getRange(row, 8).setValue(String(data.user || ''));
  return { success: true };
}

function handleDelete(data) {
  var row = findRowByUID(data.uid);
  if (row === -1) return { error: 'row not found' };
  if (!ownsRow(getSheet(), row, 8, data.user)) return { error: 'row not found' };
  getSheet().deleteRow(row);
  return { success: true };
}

// ── Recurring series (Phase G) ───────────────────────────────────────────────
// Definitions only — this never writes ledger rows. The client materializes
// occurrences into Sheet1 through the ordinary `add` action, so there is one
// row-writing path in the system, not two.

var RECURRING_HEADERS = ['SeriesID', 'User', 'Type', 'Amount', 'Category', 'Description',
                         'Cadence', 'StartDate', 'EndDate', 'Active', 'Created'];

// Created on demand so shipping this needs no manual Sheet setup.
function getRecurringSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(RECURRING_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(RECURRING_SHEET_NAME);
    sheet.appendRow(RECURRING_HEADERS);
  }
  return sheet;
}

// SeriesID lives in column A (1). Returns the 1-based row index, or -1.
function findRecurringRowById(id) {
  if (!id) return -1;
  var sheet = getRecurringSheet();
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var values = sheet.getRange(1, 1, last, 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === String(id).trim()) return i + 1;
  }
  return -1;
}

// One action, three ops — keeps doPost's switch at a single new case while
// mirroring the add/edit/delete trio the ledger already uses.
function handleRecurring(data) {
  var op = String(data.op || '').trim();
  var sheet = getRecurringSheet();

  if (op === 'add') {
    var id = (data.id && String(data.id).trim()) ? String(data.id).trim() : generateUID();
    if (findRecurringRowById(id) !== -1) return { success: true, id: id, duplicate: true };
    sheet.appendRow([
      id,
      String(data.user || ''),
      data.type,
      Number(data.amount),
      data.category,
      data.description,
      data.cadence,
      data.startDate,
      data.endDate || '',
      data.active === false ? 'FALSE' : 'TRUE',
      Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd')
    ]);
    return { success: true, id: id };
  }

  if (op === 'edit') {
    var row = findRecurringRowById(data.id);
    if (row === -1 || !ownsRow(sheet, row, 2, data.user)) return { error: 'series not found' };
    // Cols A (id), K (created) are immutable; B (user) never changes owner.
    sheet.getRange(row, 3).setValue(data.type);
    sheet.getRange(row, 4).setValue(Number(data.amount));
    sheet.getRange(row, 5).setValue(data.category);
    sheet.getRange(row, 6).setValue(data.description);
    sheet.getRange(row, 7).setValue(data.cadence);
    sheet.getRange(row, 8).setValue(data.startDate);
    sheet.getRange(row, 9).setValue(data.endDate || '');
    sheet.getRange(row, 10).setValue(data.active === false ? 'FALSE' : 'TRUE');
    return { success: true };
  }

  if (op === 'delete') {
    var delRow = findRecurringRowById(data.id);
    if (delRow === -1 || !ownsRow(sheet, delRow, 2, data.user)) return { error: 'series not found' };
    sheet.deleteRow(delRow);
    return { success: true };
  }

  return { error: 'unknown recurring op' };
}

function backfillUIDs() {
  var sheet = getSheet();
  var last = sheet.getLastRow();
  for (var r = 2; r <= last; r++) {
    var cell = sheet.getRange(r, 7);
    if (!String(cell.getValue()).trim()) cell.setValue(generateUID());
  }
}

// One-off: run manually from the Apps Script editor after the Subscriptions
// category ships (roadmap Phase E). Relabels existing "Shopping" and
// "Groceries" rows to the merged "Shopping & Groceries" category so old
// entries stay consistent with the new picklist.
function migrateShoppingGroceriesCategory() {
  var sheet = getSheet();
  var last = sheet.getLastRow();
  var range = sheet.getRange(2, 3, last - 1, 1); // Category column
  var values = range.getValues();
  var changed = 0;
  for (var i = 0; i < values.length; i++) {
    var cat = String(values[i][0]).trim();
    if (cat === 'Shopping' || cat === 'Groceries') {
      values[i][0] = 'Shopping & Groceries';
      changed++;
    }
  }
  range.setValues(values);
  return changed;
}

// ── Allow-list ───────────────────────────────────────────────────────────────

function isAllowedUser(user) {
  var raw = PropertiesService.getScriptProperties().getProperty('ALLOWED_USERS') || '';
  var list = raw.split(',').map(function (s) { return s.trim(); }).filter(String);
  if (!list.length) return true; // empty = allow-list disabled (bot semantics)
  return list.indexOf(String(user).trim()) !== -1;
}

// ── OpenAI ───────────────────────────────────────────────────────────────────

// No temperature: the gpt-5.x request schema dropped the sampling knobs
// (temperature/top_p/penalties), and sending one is a 400. The extract call's
// old 0.1 is approximated by the prompt's hard schema plus validateTransactions().
function callOpenAI(messages, maxTokens) {
  var apiKey = PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY');
  if (!apiKey) throw new Error('OPENAI_API_KEY not set in Script Properties');
  var resp = UrlFetchApp.fetch(OPENAI_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + apiKey },
    payload: JSON.stringify({
      model: OPENAI_MODEL,
      messages: messages,
      // max_tokens is rejected by gpt-5.x — the parameter is max_completion_tokens.
      max_completion_tokens: maxTokens || 800,
      reasoning_effort: OPENAI_REASONING_EFFORT
    }),
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) {
    // Carry a slice of the body: a parameter rejection is a 400 whose message
    // names the offending field, and a bare status code hides that.
    throw new Error('OpenAI ' + resp.getResponseCode() + ' ' +
                    String(resp.getContentText()).slice(0, 200));
  }
  return JSON.parse(resp.getContentText()).choices[0].message.content.trim();
}

// Tolerates a bare object (wraps it) in case the model slips — port of
// _parse_array_response().
function parseArrayResponse(raw) {
  var cleaned = raw.replace(/```json/g, '').replace(/```/g, '').trim();
  var parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) parsed = [parsed];
  return parsed;
}

// ── Validation / sanitization (port of validate_transactions) ────────────────
// Pure functions: today's date is passed in so they're unit-testable in Node.

function coerceAmount(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return raw;
  var cleaned = String(raw).toLowerCase();
  ['rm', 'myr', '$', ',', ' '].forEach(function (junk) {
    cleaned = cleaned.split(junk).join('');
  });
  var n = parseFloat(cleaned);
  return (isNaN(n) || cleaned === '' || !/^-?\d*\.?\d+$/.test(cleaned)) ? null : n;
}

function validDate(raw, todayIso) {
  if (!raw) return todayIso;
  var s = String(raw).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return todayIso;
  var d = new Date(s + 'T00:00:00Z');
  if (isNaN(d.getTime())) return todayIso;
  // round-trip check catches nonsense like 2026-02-31
  if (d.toISOString().slice(0, 10) !== s) return todayIso;
  var today = new Date(todayIso + 'T00:00:00Z');
  if (d.getTime() > today.getTime() + 2 * 86400000) return todayIso; // future guard (+2d slop)
  if (d.getUTCFullYear() < 2000) return todayIso;                    // absurdly old
  return s;
}

function normalizeCategory(cat, entryType) {
  var valid = entryType === 'Income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (valid.indexOf(cat) !== -1) return cat;
  if (cat) {
    var lower = String(cat).trim().toLowerCase();
    for (var i = 0; i < valid.length; i++) {
      if (lower === valid[i].toLowerCase()) return valid[i];
    }
  }
  return entryType === 'Income' ? 'Other Income' : 'Other';
}

// Returns {clean: [...], dropped: n}. Query objects pass through untouched.
function validateTransactions(rawList, todayIso) {
  if (!Array.isArray(rawList)) rawList = [rawList];
  var clean = [];
  var dropped = 0;

  rawList.slice(0, MAX_TRANSACTIONS).forEach(function (txn) {
    if (!txn || typeof txn !== 'object' || Array.isArray(txn)) { dropped++; return; }
    if (txn.query) { clean.push(txn); return; }

    var amount = coerceAmount(txn.amount);
    if (amount === null || amount <= 0 || amount > MAX_AMOUNT) { dropped++; return; }

    var entryType = String(txn.type || 'Expense').trim().toLowerCase() === 'income' ? 'Income' : 'Expense';
    var description = String(txn.description || '').trim() || 'Unlabeled';

    clean.push({
      type: entryType,
      amount: Math.round(amount * 100) / 100,
      category: normalizeCategory(txn.category, entryType),
      description: description.slice(0, 80),
      date: validDate(txn.date, todayIso)
    });
  });

  if (rawList.length > MAX_TRANSACTIONS) dropped += rawList.length - MAX_TRANSACTIONS;
  return { clean: clean, dropped: dropped };
}

// ── Parse action (dashboard capture — extract only, never writes) ────────────

function handleParse(data) {
  if (!isAllowedUser(data.user)) return { error: 'user not allowed' };

  var todayIso = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
  var messages;

  if (data.image_b64) {
    if (String(data.image_b64).length > MAX_IMAGE_B64_CHARS) return { error: 'image too large' };
    var captionNote = data.caption ? '\n\nPhoto caption from user: ' + String(data.caption).slice(0, 300) : '';
    messages = [{
      role: 'user',
      content: [
        { type: 'text', text: EXTRACT_PROMPT + RECEIPT_PROMPT + '\n\nToday is ' + todayIso + '. Extract the transaction from this receipt image.' + captionNote },
        { type: 'image_url', image_url: { url: 'data:' + (data.mime || 'image/jpeg') + ';base64,' + data.image_b64 } }
      ]
    }];
  } else if (data.text) {
    var text = String(data.text).slice(0, MAX_TEXT_CHARS);
    messages = [{ role: 'user', content: EXTRACT_PROMPT + '\n\nToday is ' + todayIso + '. User message: ' + text }];
  } else {
    return { error: 'nothing to parse' };
  }

  // TEMPORARY (2026-09-22): time the model's own share of the round trip, so
  // "is gpt-5.6-luna slower than gpt-4o-mini?" can be answered with numbers.
  // The client records it beside its total (index.html's parse latency probe).
  // ⚠️ Remove `ms` from the response once the model question is decided — the
  // client tolerates its absence, so the two halves can be removed separately.
  var llmStart = Date.now();
  var raw = callOpenAI(messages);
  var llmMs = Date.now() - llmStart;
  var result = validateTransactions(parseArrayResponse(raw), todayIso);

  // A query object means the model saw a question, not a transaction — surface
  // its reply as a note for the capture UI to show instead of a confirm sheet.
  var queries = result.clean.filter(function (t) { return t.query; });
  var txns = result.clean.filter(function (t) { return !t.query; });
  var out = { transactions: txns, dropped: result.dropped, ms: llmMs };
  if (!txns.length && queries.length) out.note = String(queries[0].message || 'That looks like a question — the charts below have the answers.');
  return out;
}

// ── Insights action (LLM phrasing of computed facts) ────────────────────────────

function handleInsights(data) {
  if (!data.facts || !Array.isArray(data.facts) || !data.facts.length) return { error: 'no facts' };
  var context = { month: data.month || '', observations: data.facts };
  var narrative = callOpenAI(
    [{ role: 'user', content: INSIGHTS_PROMPT + '\n\nFacts (JSON):\n' + JSON.stringify(context) }],
    160
  );
  return { narrative: narrative };
}
