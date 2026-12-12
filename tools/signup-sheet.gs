/**
 * Receives data from the start screen (launcher/launcher.js) into this Google Sheet:
 *  - "Sign-ups" tab: one row per name and email entered, with the tablet's model and screen.
 *  - "Tablets" tab: one row per tablet, updated about once an hour with its model, screen, Android
 *    version, battery, storage and how many Mushaf pages it has saved. "Last seen" shows which
 *    tablets have stopped reporting.
 *
 * One-time setup (about 5 minutes):
 *  1. Create a Google Sheet, for example "Tablet sign-ups".
 *  2. In the sheet: Extensions -> Apps Script. Delete what is there, paste this whole file, and save.
 *  3. Deploy -> New deployment -> type "Web app".
 *       Execute as: Me.   Who has access: Anyone.
 *     Deploy, allow the permissions Google asks for, and copy the Web app URL (ends in /exec).
 *  4. Paste that URL into SIGNUP.endpoint at the top of launcher/launcher.js and push to main.
 *
 * "Anyone" only lets the tablets add rows; nobody can read the sheet through this URL.
 * If you edit this script later, use Deploy -> Manage deployments -> Edit -> New version,
 * so the URL stays the same.
 */

const SHEET_NAME = 'Sign-ups';
const HEADERS = ['Received', 'Entered on tablet', 'Name', 'Email', 'Language', 'Tablet', 'Consent',
  'Model', 'Android', 'Screen (dp)', 'Approx. inches'];

const TABLETS_SHEET = 'Tablets';
// [column title, field sent by the tablet]
const TABLET_COLUMNS = [
  ['Tablet', 'device'], ['Last seen', null], ['Reported at (tablet clock)', 'time'],
  ['Model', 'model'], ['Android', 'android'], ['Platform', 'platform'],
  ['Screen (dp)', 'screen'], ['Pixels', 'pixels'], ['Pixel ratio', 'dpr'], ['Approx. inches', 'inches'],
  ['Orientation', 'orientation'], ['Memory (GB)', 'memoryGB'], ['CPU cores', 'cores'],
  ['Storage used (MB)', 'storageUsedMB'], ['Storage quota (MB)', 'storageQuotaMB'],
  ['Mushaf pages saved (of 604)', 'mushafPages'], ['Battery %', 'battery'], ['Charging', 'charging'],
  ['Kiosk mode', 'kiosk'], ['Language', 'lang'], ['Fully device ID', 'fullyId'], ['Fully device name', 'fullyName'],
];

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return ContentService.createTextOutput('bad request');
  }
  if (data.kind === 'tablet') return saveTablet(data);
  if (data.kind === 'delete') return deleteSignup(data);
  const email = String(data.email || '').trim().toLowerCase().slice(0, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return ContentService.createTextOutput('bad email');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([
      new Date(),
      safe(data.time, 40),
      safe(data.name, 80),
      safe(email, 254),
      safe(data.lang, 5),
      safe(data.device, 40),
      data.consent ? 'yes' : 'no',
      safe(data.model, 60),
      safe(data.android, 20),
      safe(data.screen, 20),
      safe(data.inches, 10),
    ]);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}

// "Delete my data" on a tablet: removes that person's rows (same email, sent from the same tablet)
// from the Sign-ups tab, and notes the deletion (without the email) in a "Deletions" tab.
function deleteSignup(data) {
  const email = String(data.email || '').trim().toLowerCase();
  const device = String(data.device || '');
  if (!email) return ContentService.createTextOutput('bad request');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let removed = 0;
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(SHEET_NAME);
    if (sheet && sheet.getLastRow() > 1) {
      const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).getValues();
      const emailCol = HEADERS.indexOf('Email'), deviceCol = HEADERS.indexOf('Tablet');
      for (let i = rows.length - 1; i >= 0; i--) {
        const rowEmail = String(rows[i][emailCol]).replace(/^'/, '').trim().toLowerCase();
        const rowDevice = String(rows[i][deviceCol]).replace(/^'/, '');
        if (rowEmail === email && rowDevice === device) { sheet.deleteRow(i + 2); removed++; }
      }
    }
    const log = book.getSheetByName('Deletions') || book.insertSheet('Deletions');
    if (log.getLastRow() === 0) { log.appendRow(['Received', 'Requested on tablet', 'Tablet', 'Rows removed']); log.setFrozenRows(1); }
    log.appendRow([new Date(), safe(data.time, 40), safe(device, 40), removed]);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}

// One row per tablet, found by its name in the first column, and overwritten with the newest status.
function saveTablet(data) {
  const name = safe(data.device, 40);
  if (!name) return ContentService.createTextOutput('bad tablet');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(TABLETS_SHEET) || book.insertSheet(TABLETS_SHEET);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(TABLET_COLUMNS.map((c) => c[0]));
      sheet.setFrozenRows(1);
    }
    const row = TABLET_COLUMNS.map(([, key]) => (key === null ? new Date() : safe(data[key], 80)));
    const last = sheet.getLastRow();
    const names = last > 1 ? sheet.getRange(2, 1, last - 1, 1).getValues().map((r) => String(r[0])) : [];
    const at = names.indexOf(name);
    if (at >= 0) sheet.getRange(at + 2, 1, 1, row.length).setValues([row]);
    else sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}

// Plain text only: a value starting with = + - @ would otherwise be run as a spreadsheet formula.
function safe(value, max) {
  const text = String(value == null ? '' : value).slice(0, max);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}
