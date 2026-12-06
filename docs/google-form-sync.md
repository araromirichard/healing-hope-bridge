# Automatic import from the Google Form

New donors from the blood donation Google Form reach the website by themselves, every 5 minutes. A small script in the form's Google Sheet sends the rows of its **Donor Registrations** tab added since its last successful send to `POST /api/google-form`. That tab is used rather than *Form Responses 1* because it carries the Donor ID the sheet already emailed to each person, and the website keeps that ID. Its Registration Date and Email Status go into the hospital's donor list. The website imports them exactly like a downloaded file on **Admin → People → Import answers**: people are matched by phone number, a registration ID already in the sheet is kept, and rows it cannot use are listed with the reason.

Nothing is made public: the sheet stays private and the website only accepts rows sent with the shared secret.

## 1. On the website (Vercel)

1. Make a secret: `openssl rand -base64 36`
2. In Vercel → Project → Settings → Environment Variables, add `GOOGLE_FORM_SYNC_SECRET` with that value (Production), then redeploy.
3. Sign in as a Coordinator or Owner, open **People → Import answers**, choose the outreach under **Automatic import from the Google Sheet** and save. Leave the email box **unticked**: the sheet already emails each donor their ID.

## 2. In the Google Sheet

Done once, by someone who can edit the responses sheet.

1. Open the sheet, then **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with [`google-form-sync.gs`](google-form-sync.gs) and save. If the donor tab is renamed, change `DONOR_TAB` to match.
3. **Project Settings** (gear icon) → **Script properties** → add:
   - `SITE_URL`: `https://hhb.livingsprings.org.ng`
   - `SECRET`: the same value as `GOOGLE_FORM_SYNC_SECRET`
4. Back in the editor, choose the `setup` function and press **Run**. Google asks for permission to read the sheet and connect to an external service. Allow it.

`setup` sends every answer already in the sheet, then keeps sending new ones every 5 minutes. Reload the sheet and a **Website** menu appears with **Send new answers now** and **Send all answers again**.

## Where to record what

- **The Google Form is not changed** by any of this. Its questions and link stay as they are.
- **Correct a donor's details in the sheet** (the Donor Registrations tab). A row edited by hand is sent again on the next run. If the phone number was corrected, the website finds the donor by their Donor ID and updates their number.
- **Record the day on the website's check-in desk**: arrival, screening, donation and package collection. The sheet's columns for these are not read by the website; the hospital's list is downloaded from the website.
- **Someone who registered on the website and on the form** was emailed two IDs. The sheet's is kept, and the website emails them once to say which to use.

## When something goes wrong

- **The website was down, or no outreach was chosen:** nothing is marked as sent, so the same rows go again on the next run.
- **A row was skipped** (no valid Nigerian phone number, no consent tick, an ID already used by someone else): it is listed under the automatic import on the Import answers page. Correct it in the sheet and it is sent again on the next run.
- **The script's own log:** Apps Script → **Executions** shows each run and the website's answer.
- **Changing the secret:** update it in Vercel and in the script properties together.
