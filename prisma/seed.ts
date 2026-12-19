import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

// Safe to run more than once: reference data is upserted, and nothing that
// the team has edited in the dashboard is overwritten.
async function main() {
  const areas = [
    { slug: "health-checks", name: "Health checks", icon: "health", description: "Eye checks, breast examinations and other screenings, brought close to home by health professionals." },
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
    ["Counselling", "Listen, support and pray with people who come for counselling."],
    ["Media", "Photos, video and posts on the day."],
    ["Protocol", "Welcome guests, guide people and keep the day running in order."],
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
    alertEmails: "",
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

  // Health checks use the stethoscope; the eye was the first draft.
  await db.programmeArea.updateMany({ where: { slug: "health-checks", icon: "eye" }, data: { icon: "health" } });

  // French versions of the seeded content. Only fills what has no French yet,
  // so anything the team has translated in the dashboard is left alone.
  const areasFr: Record<string, { name: string; description: string }> = {
    "health-checks": { name: "Bilans de santé", description: "Examens de la vue, examens des seins et autres dépistages, assurés près de chez vous par des professionnels de santé." },
    "blood-donation": { name: "Don de sang", description: "Des collectes avec des hôpitaux partenaires, pour que le sang soit disponible quand un patient en a besoin." },
    counselling: { name: "Écoute et accompagnement", description: "Une écoute attentive et confidentielle pour toute personne qui a besoin de parler, avec des conseillers formés." },
    "welfare-support": { name: "Aide sociale", description: "Des vivres et des vêtements, offerts par ceux qui le peuvent, partagés avec les familles qui en ont besoin." },
  };
  for (const [areaSlug, fr] of Object.entries(areasFr)) {
    await db.programmeArea.updateMany({ where: { slug: areaSlug, fr: { equals: Prisma.DbNull } }, data: { fr } });
  }

  const teamsFr: Record<string, { name: string; description: string }> = {
    "Registration desk": { name: "Accueil et inscriptions", description: "Accueillir les personnes et noter leurs coordonnées." },
    "Health professionals": { name: "Professionnels de santé", description: "Médecins, infirmiers, optométristes, biologistes et conseillers." },
    Welfare: { name: "Aide sociale", description: "Trier et distribuer les vivres et les vêtements." },
    Hospitality: { name: "Hospitalité", description: "Rafraîchissements et attention aux donneurs et aux visiteurs." },
    "Setup and logistics": { name: "Installation et logistique", description: "Tentes, chaises, signalétique et circulation du public." },
    Publicity: { name: "Communication", description: "Faire connaître la campagne en amont et en garder la trace le jour même." },
  };
  for (const [teamName, fr] of Object.entries(teamsFr)) {
    await db.volunteerTeam.updateMany({ where: { name: teamName, fr: { equals: Prisma.DbNull } }, data: { fr } });
  }

  const seeded = await db.outreach.findUnique({ where: { slug }, include: { services: true } });
  if (seeded && seeded.fr === null) {
    await db.outreach.update({
      where: { id: seeded.id },
      data: {
        fr: {
          title: "Collecte de sang",
          headline: "Chaque goutte sauve une vie !",
          tagline: "Soyez un héros. Offrez le don de la vie.",
          description:
            "Une collecte de sang avec l’équipe médicale de l’hôpital général d’Ibeju-Lekki, accompagnée d’examens de la vue, d’examens des seins, d’un espace d’écoute, et de vivres et de vêtements pour les familles.",
          dropOffInfo: "Point de dépôt des vivres et des vêtements : l’église, arrêt Check-point, Sangotedo. Les jours et horaires seront annoncés.",
          reasons: [
            { title: "Les patients", text: "Sauver des vies et soutenir les patients qui ont besoin de sang pendant un traitement ou une opération." },
            { title: "Les mères", text: "Aider les mères confrontées à des complications à l’accouchement à rentrer chez elles avec leur bébé." },
            { title: "Les urgences", text: "Soutenir les victimes d’accidents et les urgences, quand on n’a pas le temps de chercher un donneur." },
            { title: "Les enfants", text: "Aider les enfants et les personnes qui ont besoin de transfusions pour rester en bonne santé." },
          ],
          steps: [
            { title: "Arrivée et inscription", text: "Venez à partir de 8 h. Un bénévole vous accueille et note vos coordonnées." },
            { title: "Bref contrôle de santé", text: "L’équipe de l’hôpital vous examine en privé pour confirmer que vous pouvez donner sans risque." },
            { title: "Le don", text: "Le don lui-même dure environ 10 minutes, avec une infirmière à vos côtés du début à la fin." },
            { title: "Repos et collation", text: "Asseyez-vous quelques minutes, prenez une boisson et une collation, puis rentrez chez vous en héros." },
          ],
          eligibility: ["Avez entre 18 et 65 ans", "Pesez 50 kg ou plus", "Vous sentez en bonne santé ce jour-là", "N’avez pas donné votre sang au cours des 3 derniers mois"],
          prepare: [
            "Prenez un bon repas avant de venir",
            "Buvez beaucoup d’eau la veille et le matin même",
            "Dormez une nuit complète",
            "Portez un haut dont les manches se retroussent facilement",
            "Venez avec un ami : deux donneurs valent mieux qu’un",
          ],
          faq: [
            { title: "Est-ce que ça fait mal ?", text: "Vous sentirez une légère piqûre au moment où l’aiguille est posée. Ensuite, la plupart des donneurs disent ne presque rien sentir." },
            { title: "Est-ce sans danger ?", text: "Oui. La collecte est assurée par du personnel hospitalier formé, et une aiguille neuve, stérile et à usage unique est utilisée pour chaque donneur." },
            { title: "Combien de temps cela prend-il ?", text: "Comptez environ une heure entre votre arrivée et votre départ. Le don lui-même ne dure qu’une dizaine de minutes." },
            { title: "Quelle quantité de sang est prélevée ?", text: "Environ une unité, soit à peu près 450 ml. Votre corps reconstitue le volume en un jour ou deux." },
            { title: "Je ne peux pas donner mon sang. Comment aider autrement ?", text: "Vous pouvez offrir des vivres, des vêtements ou de l’argent, ou devenir bénévole. Partager cette page avec vos amis et voisins aide aussi." },
            { title: "Faut-il être membre de l’Église ?", text: "Pas du tout. Chacun est le bienvenu, que vous veniez pour un bilan de santé ou une écoute, pour donner ou pour être bénévole." },
          ],
        },
      },
    });
    const servicesFr: Record<string, { name: string; description: string; audience?: string }> = {
      "Blood donation drive": { name: "Collecte de sang", description: "Donnez votre sang avec l’équipe médicale de l’hôpital général d’Ibeju-Lekki." },
      "Eye checks": { name: "Examens de la vue", description: "Faites contrôler votre vue par des professionnels de santé ce jour-là." },
      "Breast examination": { name: "Examen des seins", description: "Examens des seins en toute confidentialité pour les femmes, avec des conseils sur les signes à surveiller.", audience: "Les femmes" },
      Counselling: { name: "Écoute et accompagnement", description: "Une écoute attentive et confidentielle pour toute personne qui a besoin de parler, avec des conseillers formés." },
      "Food and clothing": { name: "Vivres et vêtements", description: "Des vivres et des vêtements partagés avec les familles qui en ont besoin." },
    };
    for (const service of seeded.services) {
      const fr = servicesFr[service.name];
      if (fr && service.fr === null) await db.outreachService.update({ where: { id: service.id }, data: { fr } });
    }
  }

  // Starting team roles, the same as the team_roles migration adds. Only created
  // when missing, so the super admin's changes to them are kept.
  const roles = [
    { id: "role_admin", name: "Admin", access: ["patients"] },
    { id: "role_counsellor", name: "Counsellor", access: ["patients"] },
    { id: "role_protocol", name: "Protocol", access: ["patients"] },
    { id: "role_welfare", name: "Welfare", access: ["patients", "gifts"] },
    { id: "role_media", name: "Media", access: ["media", "results"] },
  ];
  if ((await db.teamRole.count()) === 0) await db.teamRole.createMany({ data: roles, skipDuplicates: true });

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
