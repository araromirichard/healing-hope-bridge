/**
 * Healing & Hope Bridge: send the blood donation form's answers to the website.
 *
 * Lives in the Google Sheet that collects the form's responses
 * (Extensions → Apps Script). Every 5 minutes it sends the rows added since
 * the last successful send to /api/google-form, under the sheet's heading row.
 * The website matches people by phone number, so a row sent twice is harmless.
 *
 * Setup: see docs/google-form-sync.md in the website's repository.
 * Script properties (Project Settings → Script properties):
 *   SITE_URL  e.g. https://hhb.livingsprings.org.ng
 *   SECRET    the same value as GOOGLE_FORM_SYNC_SECRET on the website
 */

/** The tab holding the form's responses: the number after "gid=" in the sheet's address. */
var RESPONSES_TAB_ID = 876634844;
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

/** Sends everything from the first answer, e.g. after correcting rows the website skipped. */
function sendAllAnswersAgain() {
  PropertiesService.getScriptProperties().setProperty("LAST_SENT_ROW", "1");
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

    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets().filter(function (s) {
      return s.getSheetId() === RESPONSES_TAB_ID;
    })[0];
    if (!sheet) throw new Error("No tab with id " + RESPONSES_TAB_ID + ". Update RESPONSES_TAB_ID.");

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    var sent = Number(props.getProperty("LAST_SENT_ROW") || "1");
    if (lastRow <= sent) return;

    // Display values keep phone numbers and dates as people see them.
    var heading = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    while (sent < lastRow) {
      var first = sent + 1;
      var count = Math.min(CHUNK, lastRow - sent);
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
      if (code !== 200) {
        // Nothing is marked as sent, so these rows go again on the next run.
        console.warn("Website answered " + code + " for rows " + first + "–" + (first + count - 1) + ": " + response.getContentText());
        return;
      }
      console.log("Rows " + first + "–" + (first + count - 1) + ": " + response.getContentText());
      sent = first + count - 1;
      props.setProperty("LAST_SENT_ROW", String(sent));
    }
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
