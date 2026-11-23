// ---- Site settings: edit these, nothing else needs to change ----
const CONFIG = {
  // WhatsApp number that receives pledges, international format without "+", e.g. "2348012345678".
  // While empty, the form tells visitors that online sign-up is not open yet.
  whatsappNumber: "",
  eventStart: "2026-12-19T08:00:00+01:00", // Lagos time (WAT)
  eventEnd: "2026-12-19T14:00:00+01:00", // assumed end time, used only for the calendar file
  eventTitle: "Healing & Hope Bridge | Community Welfare Outreach and Blood Donation Drive",
  eventLocation: "Church of God Mission Int'l, Living Springs, Check-point B/Stop, Lekki-Epe Expressway, Ogidan, Sangotedo, Lagos",
};

// ---- Mobile nav ----
const toggle = document.querySelector(".nav-toggle");
const nav = document.getElementById("site-nav");
toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("site-nav--open");
  toggle.setAttribute("aria-expanded", String(open));
});
nav.addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    nav.classList.remove("site-nav--open");
    toggle.setAttribute("aria-expanded", "false");
  }
});

// ---- Countdown ----
const start = new Date(CONFIG.eventStart).getTime();
const end = new Date(CONFIG.eventEnd).getTime();
const units = Object.fromEntries(
  [...document.querySelectorAll("[data-unit]")].map((el) => [el.dataset.unit, el])
);
const label = document.getElementById("countdown-label");

function tick() {
  const now = Date.now();
  let diff = Math.max(0, start - now);
  if (diff === 0) {
    label.textContent = now < end ? "Happening now. Come along!" : "Thank you to everyone who came. The next outreach will be announced here.";
  }
  const s = Math.floor(diff / 1000);
  const values = {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
  for (const [k, v] of Object.entries(values)) units[k].textContent = String(v).padStart(2, "0");
}
tick();
setInterval(tick, 1000);

// ---- Add to calendar (.ics) ----
const icsDate = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
document.getElementById("add-to-calendar").addEventListener("click", () => {
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Healing & Hope Bridge//Blood Donation Drive//EN",
    "BEGIN:VEVENT",
    "UID:blood-drive-2026@healing-hope-bridge",
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(CONFIG.eventStart)}`,
    `DTEND:${icsDate(CONFIG.eventEnd)}`,
    `SUMMARY:${CONFIG.eventTitle}`,
    `LOCATION:${CONFIG.eventLocation.replace(/,/g, "\\,")}`,
    "DESCRIPTION:Blood donation drive\\, eye checks\\, breast examinations\\, counselling and welfare support. If you are giving blood\\, eat well and drink plenty of water before you come.",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "blood-donation-drive.ics" });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

// ---- Share ----
const shareBtn = document.getElementById("share");
shareBtn.addEventListener("click", async () => {
  const data = {
    title: document.title,
    text: "Healing & Hope Bridge: blood donation drive, eye checks, breast examinations, counselling and more. 19 December, 8am, Sangotedo, Lagos.",
    url: location.href,
  };
  try {
    if (navigator.share) {
      await navigator.share(data);
    } else {
      await navigator.clipboard.writeText(`${data.text} ${data.url}`);
      shareBtn.textContent = "Link copied";
      setTimeout(() => (shareBtn.textContent = "Share this page"), 2500);
    }
  } catch {
    /* share sheet dismissed */
  }
});

// ---- Pledge form ----
const form = document.getElementById("pledge-form");
const status = document.getElementById("pledge-status");

const intentBoxes = [...form.querySelectorAll('input[name="intent"]')];
const bloodField = document.getElementById("blood-field");

// Blood group is only asked when "Donate blood" is ticked.
function syncBloodField() {
  bloodField.hidden = !intentBoxes.find((b) => b.dataset.intent === "blood").checked;
}
intentBoxes.forEach((b) => b.addEventListener("change", syncBloodField));

// "Pledge food items", "Sign up to volunteer" etc. pre-tick the matching choice.
document.querySelectorAll("a[data-intent]").forEach((link) =>
  link.addEventListener("click", () => {
    intentBoxes.find((b) => b.dataset.intent === link.dataset.intent).checked = true;
    syncBloodField();
  })
);

function setError(name, message) {
  form.elements[name].classList.toggle("field__input--invalid", Boolean(message));
  form.querySelector(`[data-error-for="${name}"]`).textContent = message;
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = form.elements.name.value.trim();
  const phone = form.elements.phone.value.trim();
  const intents = intentBoxes.filter((b) => b.checked).map((b) => b.value);
  const blood = form.elements.blood.value || "Not sure";

  setError("name", name.length < 2 ? "Please enter your name." : "");
  setError("phone", /^\+?[\d\s-]{10,16}$/.test(phone) ? "" : "Please enter a valid phone number.");
  form.querySelector('[data-error-for="intent"]').textContent = intents.length ? "" : "Please choose at least one.";
  const firstInvalid = form.querySelector(".field__input--invalid");
  if (firstInvalid) return firstInvalid.focus();
  if (!intents.length) return intentBoxes[0].focus();

  if (!CONFIG.whatsappNumber) {
    status.textContent = `Thank you, ${name}. Online sign-up is not open just yet, but everyone is welcome on the day. See you on 19 December at 8am!`;
    return;
  }

  const message =
    `Hello! I would like to take part in the Healing & Hope Bridge outreach (19 Dec 2026).\n\n` +
    `Name: ${name}\nPhone: ${phone}\nI want to: ${intents.join(", ")}` +
    (intents.includes("Donate blood") ? `\nBlood group: ${blood}` : "");
  window.open(`https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  status.textContent = `Thank you, ${name}! Tap send in WhatsApp to complete your pledge.`;
  form.reset();
  syncBloodField();
});
