// Ready-made message templates (migration 013). Edit them in the CRM afterwards
// (Account → Message templates); this file is only used once, on first setup.
//
// Placeholders are filled in for each lead when you send:
//   {name} {business} {area} {interest} {me} {my_phone} {website} {today}
//   {quoted} {deal} {balance} {meeting} {follow_up} {offer}
//   {price:starter} {price:business} {price:ecom} {price:software}
//   {days:starter} {days:business} {days:ecom} {days:software}
// *text* shows as bold in WhatsApp (and in email). In SMS the stars are removed.

export const messageSettings = {
  msg_header_en: "Hi {name} 👋\nThis is {me} from *Suwathe Tech Solutions*.",
  msg_footer_en: "Regards,\n*Suwathe Tech Solutions*\n📞 / WhatsApp: {my_phone}\n🌐 {website}",
  msg_header_ta: "வணக்கம் {name} 🙏\nநான் *Suwathe Tech Solutions*-லிருந்து {me}.",
  msg_footer_ta: "நன்றி,\n*Suwathe Tech Solutions*\n📞 / வாட்ஸ்அப்: {my_phone}\n🌐 {website}",
  msg_business_phone: "+91 93441 85703",
  msg_website: "suwathetechsolutions.com",
  msg_name_fallback_en: "Sir/Madam",
  msg_name_fallback_ta: "சார்/மேடம்",
};

const SITE = "https://suwathetechsolutions.com";

export const messageTemplates = [
  // ── Websites ──────────────────────────────────────────
  {
    name: "Website – introduction",
    category: "Website",
    lang: "en",
    subject: "Website for {business} – Suwathe Tech Solutions",
    title: "A website for {business}",
    body: `Thank you for your time today. Here is how we can build a website for {business}:

✅ Mobile-friendly design
✅ WhatsApp chat and call buttons
✅ Google Maps and contact form
✅ Shows up when people search on Google

*Packages*
• Starter – {price:starter} (ready in {days:starter})
• Business – {price:business} (ready in {days:business})
• Online shop – from {price:ecom} ({days:ecom})

{offer}

*How we work*
1. We talk about what you need
2. You get a fixed written quote
3. You see a preview before it goes live
4. 50% to start, 50% after you approve the preview

Tell me a convenient time and I'll call you to discuss.`,
    sms_body: "Thanks for your time today. Websites for {business} from {price:starter}, ready in {days:starter}. Samples: suwathetechsolutions.com/demos",
    link_url: `${SITE}/demos/`,
    link_label: "See sample websites",
    sort: 10,
  },
  {
    name: "இணையதளம் – அறிமுகம்",
    category: "Website",
    lang: "ta",
    subject: "{business}-க்கு இணையதளம் – Suwathe Tech Solutions",
    title: "{business}-க்கு ஒரு இணையதளம்",
    body: `இன்று பேச நேரம் ஒதுக்கியதற்கு நன்றி. {business}-க்கு நாங்கள் செய்து தரும் இணையதளம்:

✅ மொபைலில் அழகாகத் தெரியும்
✅ வாட்ஸ்அப், கால் பட்டன்கள்
✅ கூகுள் மேப், தொடர்பு படிவம்
✅ கூகுளில் தேடினால் உங்கள் கடை வரும்

*பேக்கேஜ்கள்*
• ஸ்டார்டர் – {price:starter} ({days:starter}-ல் தயார்)
• பிசினஸ் – {price:business} ({days:business}-ல் தயார்)
• ஆன்லைன் கடை – {price:ecom} முதல்

{offer}

*எப்படி செய்வோம்*
1. உங்கள் தேவையைப் பேசுவோம்
2. எழுத்தில் நிலையான விலை தருவோம்
3. லைவ் போகும் முன் உங்களுக்குக் காட்டுவோம்
4. 50% தொடங்கும்போது, 50% நீங்கள் ஒப்புக்கொண்ட பிறகு

உங்களுக்கு வசதியான நேரம் சொல்லுங்கள், அழைத்துப் பேசுகிறேன்.`,
    sms_body: "இன்று பேசியதற்கு நன்றி. {business}-க்கு இணையதளம் {price:starter} முதல். மாதிரிகள்: suwathetechsolutions.com/demos",
    link_url: `${SITE}/demos/`,
    link_label: "மாதிரி இணையதளங்கள்",
    sort: 11,
  },
  {
    name: "Website – price quote",
    category: "Website",
    lang: "en",
    subject: "Quote for your website – {business}",
    title: "Your website quote",
    body: `As we discussed, here is the price for the {business} website:

*Price: {quoted}*

What's included is in the written quote. Not included: domain, hosting and any paid tools – I'll tell you those costs separately, before we start.

*Payment:* 50% to start, 50% after you see and approve the preview.
*Free bug fixes:* 30 days (Starter) / 3 months (Business) after launch.

Shall we start? Reply here and I'll send the next steps.`,
    sms_body: "As discussed, the price for the {business} website is {quoted}. 50% to start, 50% after preview. Reply to start.",
    link_url: "",
    link_label: "",
    sort: 12,
  },
  {
    name: "Website care plan",
    category: "Website",
    lang: "en",
    subject: "Monthly care plan for your website",
    title: "Keep your website safe and up to date",
    body: `We look after your website every month so you don't have to:

• Updates and backups
• Security checks
• Small changes to text, photos and prices

*Care plans:* ₹799, ₹1,499 or ₹2,499 a month, depending on how many changes you need.

Shall I add one for {business}?`,
    sms_body: "Website care plans from ₹799/month: updates, backups, security, small changes. Reply YES to add one for {business}.",
    link_url: "",
    link_label: "",
    sort: 13,
  },
  {
    name: "Google Business Profile setup",
    category: "Website",
    lang: "en",
    subject: "Show {business} on Google Maps",
    title: "Get found on Google Maps",
    body: `When people nearby search on Google, {business} should come up with your photos, timings, phone number and reviews.

We set up and verify your Google Business Profile, add your services and photos, and show you how to ask customers for reviews.

*Price:* ₹1,000 (free with the Business website package).`,
    sms_body: "We can set up {business} on Google Maps (Google Business Profile) for ₹1,000, free with the Business website.",
    link_url: "",
    link_label: "",
    sort: 14,
  },

  // ── Software ──────────────────────────────────────────
  {
    name: "School software",
    category: "Software",
    lang: "en",
    subject: "School office system and parent app – {business}",
    title: "School office system and parent app",
    body: `Here is the school software we discussed for {business}:

• Students, admissions and attendance
• Fees with receipts, and online fee payment
• Exams and marks
• Staff attendance and salary
• Parent app: attendance, homework, fees, notices
• Transport

You can try the live demo at the link below. Tell me which parts you need and I'll suggest the right plan.`,
    sms_body: "School office system + parent app for {business}. Live demo: suwathetechsolutions.com/schools",
    link_url: `${SITE}/schools/`,
    link_label: "Open the school demo",
    sort: 20,
  },
  {
    name: "Clinic – appointment booking",
    category: "Software",
    lang: "en",
    subject: "Website with appointment booking – {business}",
    title: "Website with appointment booking",
    body: `Here is the clinic website we discussed:

• Patients book a time slot from their phone
• WhatsApp and call buttons
• Doctor profile, treatments and timings
• Google Maps and reviews

Take a look at the demo below. I can make one like it for {business}.`,
    sms_body: "Clinic website with appointment booking for {business}. Demo: suwathetechsolutions.com/demos/clinic",
    link_url: `${SITE}/demos/clinic/`,
    link_label: "See the clinic demo",
    sort: 21,
  },
  {
    name: "Custom software (CRM, billing, ERP)",
    category: "Software",
    lang: "en",
    subject: "Software for {business}",
    title: "Software made around how you work",
    body: `We build software around how your business actually works, not the other way round:

• CRM and lead follow-up
• GST billing and stock
• Bookings, orders and customer updates
• Reports you can see on your phone

*Starts from {price:software}.* The final price depends on what you need; I'll give you a fixed written quote after we talk.

When can we sit for 30 minutes to go through your process?`,
    sms_body: "Custom software (CRM, billing, ERP) for {business} from {price:software}. Fixed written quote after a short meeting.",
    link_url: "",
    link_label: "",
    sort: 22,
  },

  // ── Follow-up ─────────────────────────────────────────
  {
    name: "Gentle follow-up",
    category: "Follow-up",
    lang: "en",
    subject: "Following up – {business}",
    title: "",
    body: `Just following up on our talk about the {interest}. Did you get a chance to look at it?

If you have any questions, I'm happy to call. When is a good time?`,
    sms_body: "Following up on our talk about the {interest}. When is a good time to call?",
    link_url: "",
    link_label: "",
    sort: 30,
  },
  {
    name: "நினைவூட்டல்",
    category: "Follow-up",
    lang: "ta",
    subject: "{business} – நினைவூட்டல்",
    title: "",
    body: `நாம் பேசிய {interest} பற்றி பார்த்தீர்களா?

ஏதாவது சந்தேகம் இருந்தால் அழைத்துப் பேசுகிறேன். எப்போது வசதி?`,
    sms_body: "நாம் பேசிய {interest} பற்றி பார்த்தீர்களா? எப்போது அழைக்கலாம்?",
    link_url: "",
    link_label: "",
    sort: 31,
  },
  {
    name: "Meeting confirmation",
    category: "Follow-up",
    lang: "en",
    subject: "Our meeting – {meeting}",
    title: "Meeting confirmed",
    body: `This is to confirm our meeting on *{meeting}*.

I'll show you a few sample websites and we can talk about what {business} needs. It takes about 30 minutes.

If the time doesn't suit you, just reply and we'll change it.`,
    sms_body: "Confirming our meeting on {meeting}. Reply if you need to change the time.",
    link_url: "",
    link_label: "",
    sort: 32,
  },
  {
    name: "Thank you after meeting",
    category: "Follow-up",
    lang: "en",
    subject: "Thank you – {business}",
    title: "",
    body: `Thank you for meeting me today. As discussed, I'll send you the written quote soon.

Meanwhile you can look at our sample websites at the link below. Any questions, just message me here.`,
    sms_body: "Thank you for meeting me today. I'll send the written quote soon.",
    link_url: `${SITE}/demos/`,
    link_label: "Sample websites",
    sort: 33,
  },

  // ── Payments ──────────────────────────────────────────
  {
    name: "Payment reminder",
    category: "Payment",
    lang: "en",
    subject: "Payment reminder – {business}",
    title: "",
    body: `A gentle reminder: the balance of *{balance}* for the {business} project is due.

You can pay by UPI or bank transfer. Please send a screenshot once done. Thank you!`,
    sms_body: "Reminder: balance {balance} for the {business} project is due. UPI or bank transfer. Thank you!",
    link_url: "",
    link_label: "",
    sort: 40,
  },
  {
    name: "Renewal reminder",
    category: "Payment",
    lang: "en",
    subject: "Renewal due – {business}",
    title: "",
    body: `Your website's domain / hosting renewal is coming up. Please renew on time so the website and email keep working without a break.

Reply here and I'll send the amount and payment details.`,
    sms_body: "Your website domain/hosting renewal is due soon. Reply for the amount and payment details.",
    link_url: "",
    link_label: "",
    sort: 41,
  },
];
