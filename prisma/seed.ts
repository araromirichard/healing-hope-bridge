import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

// Safe to run more than once: reference data is upserted, and nothing that
// the team has edited in the dashboard is overwritten.
async function main() {
  const areas = [
    { slug: "health-checks", name: "Health checks", icon: "eye", description: "Eye checks, breast examinations and other screenings, brought close to home by health professionals." },
    { slug: "blood-donation", name: "Blood donation", icon: "drop", description: "Donation drives with hospital partners, so that blood is there when a patient needs it." },
    { slug: "counselling", name: "Counselling", icon: "chat", description: "A private, listening ear for anyone who needs to talk, with trained counsellors." },
    { slug: "welfare-support", name: "Welfare support", icon: "bag", description: "Food items and clothing, given by those who can, shared with families who need them." },
  ];
  for (const [order, area] of areas.entries()) {
    await db.programmeArea.upsert({ where: { slug: area.slug }, update: {}, create: { ...area, order } });
  }

  const teams = [
    ["Registration desk", "Welcome people and take their details."],
    ["Health professionals", "Doctors, nurses, optometrists, lab scientists and counsellors."],
    ["Welfare", "Sort and share out food items and clothes."],
    ["Hospitality", "Refreshments and care for donors and guests."],
    ["Setup and logistics", "Tents, chairs, signs and crowd flow."],
    ["Publicity", "Spread the word before, capture each outreach as it happens."],
  ];
  for (const [order, [name, description]] of teams.entries()) {
    await db.volunteerTeam.upsert({ where: { name }, update: {}, create: { name, description, order } });
  }

  // Empty values are placeholders: the church fills them in under Admin → Settings.
  const settings: Record<string, string> = {
    contactPhone: "",
    contactWhatsapp: "",
    contactEmail: "",
    socialHandle: "@CGMI_LSPRINGS",
    facebookUrl: "",
    instagramUrl: "",
    youtubeUrl: "",
    xUrl: "",
    bankAccountName: "",
    bankName: "",
    bankAccountNumber: "",
    bankNarration: "HHB",
    mostNeededItems: "",
  };
  for (const [key, value] of Object.entries(settings)) {
    await db.siteSetting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  const slug = "blood-donation-drive-december-2026";
  if (!(await db.outreach.findUnique({ where: { slug } }))) {
    const area = Object.fromEntries((await db.programmeArea.findMany()).map((a) => [a.slug, a.id]));
    await db.outreach.create({
      data: {
        slug,
        title: "Blood Donation Drive",
        headline: "Every drop saves a life!",
        tagline: "Be a Hero. Give the Gift of Life.",
        description:
          "A blood donation drive with the medical team from Ibeju-Lekki General Hospital, alongside eye checks, breast examinations, counselling, and food and clothing for families.",
        startsAt: new Date("2026-12-19T08:00:00+01:00"),
        endsAt: new Date("2026-12-19T14:00:00+01:00"),
        venueName: "Church of God Mission Int’l, Living Springs",
        address: "Check-point B/Stop, Lekki-Epe Expressway, Ogidan, Sangotedo, Lagos",
        mapUrl: "https://www.google.com/maps/search/?api=1&query=Check-point+Bus+Stop%2C+Lekki-Epe+Expressway%2C+Ogidan%2C+Sangotedo%2C+Lagos",
        flyerUrl: "/flyer.jpg",
        partners: "Ibeju-Lekki General Hospital",
        status: "PUBLISHED",
        dropOffInfo: "Drop-off point for food and clothes: the church, Check-point B/Stop, Sangotedo. Days and times will be announced.",
        reasons: [
          { title: "Patients in need", text: "Save lives and support patients in need of blood during treatment and surgery." },
          { title: "Mothers", text: "Help mothers experiencing childbirth complications make it home with their babies." },
          { title: "Emergencies", text: "Support accident and emergency patients, when there is no time to search for a donor." },
          { title: "Children", text: "Help children and individuals who require blood transfusion to stay well." },
        ],
        steps: [
          { title: "Arrive & register", text: "Come from 8am. A volunteer welcomes you and takes your details." },
          { title: "Quick health check", text: "The hospital team checks you privately to confirm it is safe for you to give." },
          { title: "Donate", text: "The donation itself takes around 10 minutes, with a nurse beside you throughout." },
          { title: "Rest & refresh", text: "Sit for a few minutes, have something to drink and eat, then head home a hero." },
        ],
        eligibility: [
          "Are between 18 and 65 years old",
          "Weigh 50kg or more",
          "Feel healthy and well on the day",
          "Have not donated blood in the last 3 months",
        ],
        prepare: [
          "Eat a good meal before you arrive",
          "Drink plenty of water the day before and that morning",
          "Get a full night’s sleep",
          "Wear a top with sleeves that roll up easily",
          "Bring a friend: two donors are better than one",
        ],
        faq: [
          { title: "Does it hurt?", text: "You will feel a brief pinch when the needle goes in. After that, most donors say they feel very little." },
          { title: "Is it safe?", text: "Yes. The drive is run by trained hospital staff, and a new, sterile, single-use needle is used for every donor." },
          { title: "How long does it take?", text: "Plan for about an hour from arrival to leaving. The donation itself is only around 10 minutes." },
          { title: "How much blood is taken?", text: "About one unit, roughly 450ml. Your body replaces the fluid within a day or two." },
          { title: "I can’t give blood. How else can I help?", text: "You can give food items, clothes or cash, or volunteer. Sharing this page with friends and neighbours helps too." },
          { title: "Do I have to be a member of the church?", text: "Not at all. Everyone in the community is welcome, whether you are coming for a health check or counselling, to give, or to volunteer." },
        ],
        services: {
          create: [
            { order: 0, programmeAreaId: area["blood-donation"], name: "Blood donation drive", description: "Give blood with the medical team from Ibeju-Lekki General Hospital.", provider: "Ibeju-Lekki General Hospital" },
            { order: 1, programmeAreaId: area["health-checks"], name: "Eye checks", description: "Have your eyes checked by health professionals on the day." },
            { order: 2, programmeAreaId: area["health-checks"], name: "Breast examination", description: "Private breast examinations for women, with guidance on what to look out for.", audience: "Women" },
            { order: 3, programmeAreaId: area["counselling"], name: "Counselling", description: "A private, listening ear for anyone who needs to talk, with trained counsellors." },
            { order: 4, programmeAreaId: area["welfare-support"], name: "Food and clothing", description: "Food items and clothing shared with families who need them." },
          ],
        },
      },
    });
  }

  // First admin, only when there is none yet.
  const { SEED_ADMIN_EMAIL: email, SEED_ADMIN_PASSWORD: password, SEED_ADMIN_NAME: name } = process.env;
  if ((await db.adminUser.count()) === 0) {
    if (email && password) {
      await db.adminUser.create({
        data: { email: email.toLowerCase(), name: name || "Admin", role: "OWNER", passwordHash: await bcrypt.hash(password, 12) },
      });
      console.log(`Created owner account for ${email}`);
    } else {
      console.warn("No admin created: set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env, then run the seed again.");
    }
  }
}

main()
  .then(() => db.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await db.$disconnect();
    process.exit(1);
  });
