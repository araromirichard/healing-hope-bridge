/**
 * Healing & Hope Bridge: send the blood donation form's answers to the website.
 *
 * Lives in the Google Sheet that collects the form's responses
 * (Extensions → Apps Script). Every 5 minutes it sends the rows of the
 * "Donor Registrations" tab added since the last successful send to
 * /api/google-form, under the tab's heading row. That tab, not the raw
 * responses, carries the Donor ID each person was already emailed, so the
 * website keeps the same ID. A row someone corrects by hand is sent again on the
 * next run, so the sheet is the one place to correct a donor's details.
 * Nothing here changes the Google Form itself.
 * The website matches people by phone number, so a row sent twice is harmless.
 *
 * Setup: see docs/google-form-sync.md in the website's repository.
 * Script properties (Project Settings → Script properties):
 *   SITE_URL  e.g. https://hhb.livingsprings.org.ng
 *   SECRET    the same value as GOOGLE_FORM_SYNC_SECRET on the website
 */

/** The tab with one row per donor and their Donor ID. */
var DONOR_TAB = "Donor Registrations";
/** Rows per request, to keep each one well inside the website's time limit. */
var CHUNK = 150;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Website")
    .addItem("Send new answers now", "sendNewAnswers")
    .addItem("Send all answers again", "sendAllAnswersAgain")
    .addSeparator()
    .addItem("Turn on automatic sending", "setup")
    .addToUi();
}

/** Run once (or from the Website menu): sends every 5 minutes from now on. */
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "sendNewAnswers") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("sendNewAnswers").timeBased().everyMinutes(5).create();
  sendNewAnswers();
}

/**
 * Runs by itself when someone edits the sheet by hand (not when a script or the form adds rows).
 * It only notes which rows of the donor tab changed; the next run sends them again.
 */
function onEdit(e) {
  var range = e && e.range;
  if (!range || range.getSheet().getName() !== DONOR_TAB) return;
  var props = PropertiesService.getScriptProperties();
  var sent = Number(props.getProperty("LAST_SENT_ROW") || "1");
  var edited = readEdited(props);
  for (var row = Math.max(2, range.getRow()); row <= range.getLastRow(); row++) {
    if (row <= sent) edited[row] = true; // rows not sent yet go with the new ones
  }
  props.setProperty("EDITED_ROWS", Object.keys(edited).join(","));
}

function readEdited(props) {
  var edited = {};
  (props.getProperty("EDITED_ROWS") || "").split(",").forEach(function (row) {
    if (row) edited[row] = true;
  });
  return edited;
}

/** Sends everything from the first answer, e.g. after correcting rows the website skipped. */
function sendAllAnswersAgain() {
  var props = PropertiesService.getScriptProperties();
  props.setProperty("LAST_SENT_ROW", "1");
  props.deleteProperty("EDITED_ROWS");
  sendNewAnswers();
}

function sendNewAnswers() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return; // another run is already sending
  try {
    var props = PropertiesService.getScriptProperties();
    var siteUrl = (props.getProperty("SITE_URL") || "").replace(/\/$/, "");
    var secret = props.getProperty("SECRET") || "";
    if (!siteUrl || !secret) throw new Error("Set SITE_URL and SECRET under Project Settings → Script properties.");

    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DONOR_TAB);
    if (!sheet) throw new Error('No tab called "' + DONOR_TAB + '". Update DONOR_TAB.');

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    // Display values keep phone numbers and dates as people see them.
    var heading = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    var post = function (first, count) {
      var rows = sheet.getRange(first, 1, count, lastCol).getDisplayValues();
      var csv = [heading].concat(rows).map(toCsvLine).join("\r\n");
      var response = UrlFetchApp.fetch(siteUrl + "/api/google-form", {
        method: "post",
        contentType: "text/csv; charset=utf-8",
        payload: csv,
        headers: { Authorization: "Bearer " + secret, "X-First-Row": String(first) },
        muteHttpExceptions: true,
      });
      var code = response.getResponseCode();
      var rowsText = "Rows " + first + "–" + (first + count - 1);
      if (code !== 200) console.warn("Website answered " + code + " for " + rowsText + ": " + response.getContentText());
      else console.log(rowsText + ": " + response.getContentText());
      return code === 200;
    };

    // New rows first. Nothing is marked as sent until the website accepts it, so a failure is retried next run.
    var sent = Number(props.getProperty("LAST_SENT_ROW") || "1");
    while (sent < lastRow) {
      var count = Math.min(CHUNK, lastRow - sent);
      if (!post(sent + 1, count)) return;
      sent += count;
      props.setProperty("LAST_SENT_ROW", String(sent));
    }

    // Then rows corrected by hand, each run of neighbouring rows in one request.
    var edited = Object.keys(readEdited(props)).map(Number).filter(function (row) {
      return row >= 2 && row <= lastRow;
    }).sort(function (a, b) {
      return a - b;
    });
    var done = {};
    for (var i = 0; i < edited.length; ) {
      var start = edited[i];
      var end = start;
      while (i + 1 < edited.length && edited[i + 1] === end + 1 && end - start + 1 < CHUNK) end = edited[++i];
      i++;
      if (!post(start, end - start + 1)) break;
      for (var row = start; row <= end; row++) done[row] = true;
    }
    // Keep what failed, and anything edited while this run was sending.
    var left = Object.keys(readEdited(props)).filter(function (row) {
      return !done[row];
    });
    props.setProperty("EDITED_ROWS", left.join(","));
  } finally {
    lock.releaseLock();
  }
}

function toCsvLine(cells) {
  return cells
    .map(function (cell) {
      var text = String(cell);
      return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    })
    .join(",");
}
