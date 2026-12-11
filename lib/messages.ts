// Message templates: filling in a lead's details and shaping the text for
// WhatsApp, SMS or email. Used on the server and in the browser.

export type Channel = "whatsapp" | "sms" | "email";
export const CHANNELS: { id: Channel; en: string; icon: string }[] = [
  { id: "whatsapp", en: "WhatsApp", icon: "💬" },
  { id: "sms", en: "SMS", icon: "✉️" },
  { id: "email", en: "Email", icon: "📧" },
];
export const channelName = (c: string) => CHANNELS.find((x) => x.id === c)?.en ?? c;

export const LANGS = [
  { id: "en", en: "English" },
  { id: "ta", en: "தமிழ்" },
] as const;

export const TEMPLATE_CATEGORIES = ["Website", "Software", "Follow-up", "Payment", "General"];

export type TemplateImage = { id: number; alt: string };
export type MessageTemplate = {
  id: number; name: string; category: string; lang: string; channels: string[];
  subject: string; title: string; body: string; sms_body: string; images: TemplateImage[];
  link_url: string; link_label: string; use_header: boolean; use_footer: boolean; active: boolean; sort: number;
};
export type MessageSettings = {
  msg_header_en: string; msg_footer_en: string; msg_header_ta: string; msg_footer_ta: string;
  msg_business_phone: string; msg_website: string; msg_name_fallback_en: string; msg_name_fallback_ta: string;
};
export const SETTING_KEYS: (keyof MessageSettings)[] = [
  "msg_header_en", "msg_footer_en", "msg_header_ta", "msg_footer_ta",
  "msg_business_phone", "msg_website", "msg_name_fallback_en", "msg_name_fallback_ta",
];

/** Values for {placeholders}. Keys are the text inside the braces, e.g. "name", "price:starter". */
export type Vars = Record<string, string>;

/** The placeholders shown as buttons in the template editor. */
export const PLACEHOLDERS: { key: string; en: string }[] = [
  { key: "name", en: "Contact name" },
  { key: "business", en: "Business name" },
  { key: "area", en: "Area" },
  { key: "interest", en: "Interested in" },
  { key: "me", en: "Your first name" },
  { key: "my_phone", en: "Business phone" },
  { key: "website", en: "Website" },
  { key: "quoted", en: "Quoted price" },
  { key: "deal", en: "Deal price" },
  { key: "balance", en: "Balance to pay" },
  { key: "meeting", en: "Meeting time" },
  { key: "follow_up", en: "Next follow-up" },
  { key: "today", en: "Today's date" },
  { key: "offer", en: "Festival offer line" },
  { key: "price:starter", en: "Starter price" },
  { key: "price:business", en: "Business price" },
  { key: "price:ecom", en: "Online shop price" },
  { key: "price:software", en: "Software price" },
  { key: "days:starter", en: "Starter delivery" },
  { key: "days:business", en: "Business delivery" },
];

const TOKEN = /\{([a-z_]+(?::[a-z_]+)?)\}/g;

/** Fills {placeholders}. A line holding only a placeholder with no value is dropped;
 *  unknown placeholders are left as they are so you can spot them. */
export function fill(text: string, vars: Vars) {
  if (!text) return "";
  return text
    .split("\n")
    .flatMap((line) => {
      const onlyToken = /^\s*\{[a-z_:]+\}\s*$/.test(line);
      const out = line.replace(TOKEN, (m, k: string) => (k in vars ? vars[k] : m));
      return onlyToken && !out.trim() ? [] : [out];
    })
    .join("\n");
}

/** Placeholders a text uses that have no value for this lead (e.g. {quoted} not set). */
export function missing(text: string, vars: Vars) {
  const out = new Set<string>();
  for (const m of text.matchAll(TOKEN)) if (!(m[1] in vars) || (!vars[m[1]] && m[1] !== "offer")) out.add(m[1]);
  return [...out];
}

const lang = (t: Pick<MessageTemplate, "lang">) => (t.lang === "ta" ? "ta" : "en");
export const header = (t: MessageTemplate, s: MessageSettings) => (t.use_header ? s[`msg_header_${lang(t)}`] : "");
export const footer = (t: MessageTemplate, s: MessageSettings) => (t.use_footer ? s[`msg_footer_${lang(t)}`] : "");

/** The page with the template's photos, title and text, for WhatsApp / SMS / email. */
export const photoPagePath = (id: number) => `/p/${id}`;

/** Builds the message for one channel. Returns the text to send (and an email subject). */
export function compose(t: MessageTemplate, s: MessageSettings, vars: Vars, channel: Channel, origin: string) {
  const v = { ...vars, name: vars.name || s[`msg_name_fallback_${lang(t)}`] || "" };
  const parts: string[] = [];
  const h = fill(header(t, s), v);
  if (h) parts.push(h);
  const sms = channel === "sms";
  if (t.title && !sms) parts.push(`*${fill(t.title, v)}*`);
  parts.push(fill(sms && t.sms_body ? t.sms_body : t.body, v));
  const links: string[] = [];
  // A short SMS text is written to stand alone, so its link line is left out.
  if (t.link_url && !(sms && t.sms_body)) links.push(`${t.link_label ? `${fill(t.link_label, v)}: ` : "👉 "}${t.link_url}`);
  // Photos can't travel inside a WhatsApp / SMS link message, so they go on a page;
  // WhatsApp shows the first photo as a preview of that link.
  if (t.images.length) links.push(`📷 ${t.lang === "ta" ? "படங்கள்" : "Photos"}: ${origin}${photoPagePath(t.id)}`);
  // A sent email shows the photos and a button instead, so the links stay out of its text
  // (they're added back only when the email goes through the phone's mail app).
  if (links.length && channel !== "email") parts.push(links.join("\n"));
  const f = fill(footer(t, s), v);
  if (f && !(sms && t.sms_body)) parts.push(f);
  let text = parts.filter((p) => p.trim()).join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
  if (sms) text = plain(text);
  const subject = fill(t.subject || t.title || t.name, v).replace(/\*/g, "");
  return { text, subject, links: links.map((l) => (sms ? plain(l) : l)) };
}

/** WhatsApp-style *bold* and _italic_ removed, for SMS. */
export const plain = (s: string) => s.replace(/\*([^*\n]+)\*/g, "$1").replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, "$1$2");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const inline = (s: string) =>
  esc(s)
    .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0a66d8">$1</a>');

/** Email body as HTML: the (edited) text, then the photos and a button for the link. */
export function emailHtml(text: string, t: Pick<MessageTemplate, "images" | "link_url" | "link_label"> | null, origin: string) {
  const blocks = text.split(/\n{2,}/).map((b) => {
    const lines = b.split("\n");
    const bullet = lines.every((l) => /^\s*([•\-✅]|\d+\.)\s/.test(l));
    if (bullet) return `<p style="margin:0 0 14px">${lines.map(inline).join("<br>")}</p>`;
    const head = lines.length === 1 && /^\*[^*]+\*$/.test(lines[0].trim());
    if (head) return `<h2 style="margin:4px 0 12px;font-size:20px;color:#071b3d">${esc(lines[0].trim().slice(1, -1))}</h2>`;
    return `<p style="margin:0 0 14px">${lines.map(inline).join("<br>")}</p>`;
  });
  const imgs = (t?.images ?? [])
    .map((i) => `<img src="${origin}/api/public/media/${i.id}" alt="${esc(i.alt)}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border-radius:10px;margin:0 0 12px">`)
    .join("");
  const btn = t?.link_url
    ? `<p style="margin:6px 0 18px"><a href="${esc(t.link_url)}" style="display:inline-block;background:#0a66d8;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:999px">${esc(t.link_label || "Open")}</a></p>`
    : "";
  // Photos and the button go before the sign-off (the last block).
  const sign = blocks.length > 1 ? blocks.pop()! : "";
  return `<!doctype html><html><body style="margin:0;background:#f4f7fc"><div style="max-width:600px;margin:0 auto;padding:24px 20px;background:#fff;font:16px/1.55 Arial,Helvetica,sans-serif;color:#0a1a33">${blocks.join("")}${imgs}${btn}${sign}</div></body></html>`;
}

/** Phone number as digits with the country code, for wa.me and sms: links. */
export function intlDigits(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  if (d.length === 11 && d.startsWith("0")) return `91${d.slice(1)}`;
  return d;
}
