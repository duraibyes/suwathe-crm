import "server-only";
import { headers } from "next/headers";
import { query } from "./db";
import { getOffers, getPackages } from "./website";
import { dateTime, inr, longDate, todayISO } from "./format";
import { SETTING_KEYS, type MessageSettings, type MessageTemplate, type Vars } from "./messages";

export const getTemplates = (activeOnly = false) =>
  query<MessageTemplate>(
    `SELECT id, name, category, lang, channels, subject, title, body, sms_body, images, link_url, link_label,
            use_header, use_footer, active, sort
       FROM message_templates ${activeOnly ? "WHERE active" : ""} ORDER BY sort, id`,
  );

export async function getMessageSettings(): Promise<MessageSettings> {
  const rows = await query<{ key: string; value: string }>("SELECT key, value FROM app_settings WHERE key = ANY($1::text[])", [SETTING_KEYS]);
  const s = Object.fromEntries(SETTING_KEYS.map((k) => [k, ""])) as MessageSettings;
  for (const r of rows) s[r.key as keyof MessageSettings] = r.value;
  return s;
}

/** This CRM's own address (for photo links), e.g. https://suwathe-crm.vercel.app */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (/^localhost|^127\./.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

/** Prices, delivery times and the festival offer running today (same as the website). */
export async function businessVars(settings: MessageSettings): Promise<Vars> {
  const [packages, offers] = await Promise.all([getPackages(), getOffers()]);
  const v: Vars = { my_phone: settings.msg_business_phone, website: settings.msg_website, today: longDate(todayISO()) };
  for (const p of packages) {
    v[`price:${p.id}`] = inr(p.price);
    v[`days:${p.id}`] = p.days;
  }
  const today = todayISO();
  const live = offers.find((o) => o.active && o.starts_on <= today && o.ends_on >= today);
  const pct = live ? Math.max(live.pct_starter, live.pct_business, live.pct_ecom, live.pct_software) : 0;
  v.offer = live && pct > 0 ? `🎉 *${live.name}: up to ${pct}% off* till ${longDate(live.ends_on)}` : "";
  return v;
}

export type LeadForMessage = {
  business_name: string; contact_name: string | null; area: string | null; interest: string | null;
  quoted_amount: number | null; deal_amount: number | null; meeting_at: string | Date | null; next_follow_up: string | null;
};

export function leadVars(lead: LeadForMessage, me: string, balance: number | null): Vars {
  const v: Vars = {
    name: lead.contact_name?.trim() ?? "",
    business: lead.business_name,
    area: lead.area ?? "",
    interest: lead.interest || "website",
    me: me.split(" ")[0],
  };
  if (lead.quoted_amount) v.quoted = inr(lead.quoted_amount);
  if (lead.deal_amount) v.deal = inr(lead.deal_amount);
  if (balance) v.balance = inr(balance);
  if (lead.meeting_at) v.meeting = dateTime(lead.meeting_at);
  if (lead.next_follow_up) v.follow_up = longDate(lead.next_follow_up);
  return v;
}
