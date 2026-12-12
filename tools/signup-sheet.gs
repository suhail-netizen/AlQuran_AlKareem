/**
 * Receives the name and email sign-ups from the start screen (launcher/launcher.js) and adds each
 * one as a row in this Google Sheet.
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
const HEADERS = ['Received', 'Entered on tablet', 'Name', 'Email', 'Language', 'Tablet', 'Consent'];

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return ContentService.createTextOutput('bad request');
  }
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
    ]);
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
