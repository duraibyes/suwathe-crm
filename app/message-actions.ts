"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser } from "@/lib/auth";
import { assertLead } from "@/lib/leads";
import { one, query } from "@/lib/db";
import { CHANNELS, SETTING_KEYS, TEMPLATE_CATEGORIES, channelName, emailHtml, type Channel, type TemplateImage } from "@/lib/messages";
import { siteOrigin } from "@/lib/messages-server";

const str = (f: FormData, k: string, max = 4000) => String(f.get(k) ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
const EMAIL = /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[a-z]{2,}$/i;

// ── templates (admin) ───────────────────────────────────
export async function saveTemplate(f: FormData) {
  const admin = await requireAdmin();
  const id = parseInt(str(f, "id"), 10) || null;
  const name = str(f, "name", 120);
  const body = str(f, "body", 6000);
  if (!name || !body) redirect(`/templates/${id ?? "new"}?error=${encodeURIComponent("Give the template a name and some text.")}`);

  const channels = CHANNELS.map((c) => c.id).filter((c) => f.get(`ch_${c}`) === "on");
  let images: TemplateImage[] = [];
  try {
    const raw = JSON.parse(str(f, "images", 20000) || "[]");
    if (Array.isArray(raw)) images = raw.filter((i) => Number.isInteger(i?.id) && i.id > 0).slice(0, 12).map((i) => ({ id: i.id, alt: String(i.alt ?? "").slice(0, 200) }));
  } catch { /* keep none */ }
  const link = str(f, "link_url", 500);
  if (link && !/^https?:\/\//i.test(link)) redirect(`/templates/${id ?? "new"}?error=${encodeURIComponent("The link must start with https://")}`);
  const category = str(f, "category", 40) || TEMPLATE_CATEGORIES[0];

  const values = [
    name, category, str(f, "lang") === "ta" ? "ta" : "en", channels.length ? channels : ["whatsapp", "sms", "email"],
    str(f, "subject", 200), str(f, "title", 200), body, str(f, "sms_body", 1000), JSON.stringify(images),
    link, str(f, "link_label", 80), f.get("use_header") === "on", f.get("use_footer") === "on", f.get("active") === "on",
    parseInt(str(f, "sort"), 10) || 100, admin.id,
  ];
  if (id) {
    await query(
      `UPDATE message_templates SET name=$2, category=$3, lang=$4, channels=$5, subject=$6, title=$7, body=$8, sms_body=$9,
         images=$10, link_url=$11, link_label=$12, use_header=$13, use_footer=$14, active=$15, sort=$16, updated_by=$17, updated_at=now()
       WHERE id=$1`,
      [id, ...values],
    );
  } else {
    await query(
      `INSERT INTO message_templates (name, category, lang, channels, subject, title, body, sms_body, images, link_url, link_label,
         use_header, use_footer, active, sort, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      values,
    );
  }
  revalidatePath("/", "layout");
  redirect(`/templates?saved=${encodeURIComponent(`${name} saved`)}`);
}

export async function deleteTemplate(f: FormData) {
  await requireAdmin();
  const id = parseInt(str(f, "id"), 10);
  if (str(f, "confirm") !== "yes") redirect(`/templates/${id}`);
  await query("DELETE FROM message_templates WHERE id = $1", [id]);
  revalidatePath("/", "layout");
  redirect(`/templates?saved=${encodeURIComponent("Template deleted")}`);
}

export async function saveMessageSettings(f: FormData) {
  await requireAdmin();
  for (const k of SETTING_KEYS) {
    if (!f.has(k)) continue;
    await query(
      "INSERT INTO app_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()",
      [k, str(f, k, 1000)],
    );
  }
  revalidatePath("/", "layout");
  redirect(`/templates?saved=${encodeURIComponent("Header and footer saved")}#common`);
}

// ── sending (any signed-in user, for leads they can see) ─
async function noteSent(leadId: number, userId: number, status: string, channel: Channel, templateName: string | null, to?: string) {
  const what = `${channelName(channel)} sent${templateName ? `: ${templateName}` : ""}${to ? ` (to ${to})` : ""}`;
  if (status === "new") {
    await query("UPDATE leads SET status = 'contacted', updated_at = now() WHERE id = $1", [leadId]);
    await query("INSERT INTO activities (lead_id, user_id, type, summary) VALUES ($1, $2, 'status', 'Status: New → Contacted')", [leadId, userId]);
  } else {
    await query("UPDATE leads SET updated_at = now() WHERE id = $1", [leadId]);
  }
  // after the status line, so the message shows on top of the history
  await query("INSERT INTO activities (lead_id, user_id, type, summary) VALUES ($1, $2, 'message', $3)", [leadId, userId, what]);
}

/** Called when WhatsApp / SMS / the mail app is opened with a message, so it shows in the lead's history. */
export async function recordMessage(leadId: number, channel: Channel, templateName: string | null, email?: string) {
  const user = await requireUser();
  const lead = await assertLead(user, leadId);
  if (!CHANNELS.some((c) => c.id === channel)) return { ok: false };
  if (channel === "email" && email && EMAIL.test(email)) {
    await query("UPDATE leads SET email = $2 WHERE id = $1 AND (email IS NULL OR email = '')", [leadId, email.trim()]);
  }
  await noteSent(leadId, user.id, lead.status, channel, templateName?.slice(0, 120) ?? null, channel === "email" ? email : undefined);
  revalidatePath(`/leads/${leadId}`);
  return { ok: true };
}

/** True when the CRM can send emails itself (photos inside the email). */
export async function emailReady() {
  return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** Sends the email from the CRM through Resend (needs RESEND_API_KEY and EMAIL_FROM in Vercel). */
export async function sendEmail(input: { leadId: number; to: string; subject: string; text: string; templateId: number | null }) {
  const user = await requireUser();
  const lead = await assertLead(user, input.leadId);
  const to = String(input.to ?? "").trim();
  const subject = String(input.subject ?? "").trim().slice(0, 200);
  const text = String(input.text ?? "").trim().slice(0, 10000);
  if (!EMAIL.test(to)) return { ok: false, error: "Enter a correct email address." };
  if (!subject || !text) return { ok: false, error: "Subject and message can't be empty." };
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) return { ok: false, error: "Email sending isn't set up yet. Use “Open mail app” instead." };

  const t = input.templateId
    ? await one<{ name: string; images: TemplateImage[]; link_url: string; link_label: string }>(
        "SELECT name, images, link_url, link_label FROM message_templates WHERE id = $1", [input.templateId])
    : null;
  const origin = await siteOrigin();
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from, to: [to], subject,
      html: emailHtml(text, t, origin),
      text: [text.replace(/\*([^*\n]+)\*/g, "$1"), t?.link_url ? `${t.link_label || "Link"}: ${t.link_url}` : ""].filter(Boolean).join("\n\n"),
      ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
    }),
  }).catch(() => null);
  if (!res || !res.ok) {
    const msg = res ? ((await res.json().catch(() => ({}))) as { message?: string }).message : null;
    return { ok: false, error: `Email not sent${msg ? `: ${msg}` : ". Check the internet and try again."}` };
  }
  await query("UPDATE leads SET email = $2 WHERE id = $1 AND (email IS NULL OR email = '')", [input.leadId, to]);
  await noteSent(input.leadId, user.id, lead.status, "email", t?.name ?? null, to);
  revalidatePath(`/leads/${input.leadId}`);
  return { ok: true };
}
