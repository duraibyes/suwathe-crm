"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recordMessage, sendEmail } from "@/app/message-actions";
import {
  CHANNELS, LANGS, compose, emailHtml, fill, intlDigits, missing, plain, PLACEHOLDERS,
  type Channel, type MessageSettings, type MessageTemplate, type Vars,
} from "@/lib/messages";

// "Send message" on a lead: pick WhatsApp / SMS / email, tap a ready-made template,
// check the text (it's filled in with the lead's details), and send. Everything
// stays in the CRM; the message is noted in the lead's history.

const BLANK: MessageTemplate = {
  id: 0, name: "Just header & footer", category: "", lang: "en", channels: ["whatsapp", "sms", "email"], subject: "", title: "",
  body: "", sms_body: "", images: [], link_url: "", link_label: "", use_header: true, use_footer: true, active: true, sort: 0,
};
const label = (k: string) => PLACEHOLDERS.find((p) => p.key === k)?.en ?? k;
const remember = (k: string, v?: string) => {
  try { if (v === undefined) return localStorage.getItem(k) ?? ""; localStorage.setItem(k, v); } catch { /* private mode */ }
  return "";
};

export default function SendMessage({
  leadId, business, phone, email, vars, templates, settings, origin, canSendEmail, canEdit, autoOpen,
}: {
  leadId: number; business: string; phone: string; email: string | null; vars: Vars; templates: MessageTemplate[];
  settings: MessageSettings; origin: string; canSendEmail: boolean; canEdit: boolean; autoOpen?: Channel | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!!autoOpen);
  const [channel, setChannel] = useState<Channel>(autoOpen ?? "whatsapp");
  const [lang, setLang] = useState<"en" | "ta" | "all">("all");
  const [cat, setCat] = useState("all");
  const [picked, setPicked] = useState<MessageTemplate | null>(null);
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");
  const [to, setTo] = useState(email ?? "");
  const [toast, setToast] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const [canShareFiles, setCanShareFiles] = useState(false);

  useEffect(() => {
    if (!autoOpen) {
      const c = remember("msg-channel") as Channel;
      if (CHANNELS.some((x) => x.id === c)) setChannel(c);
    }
    const l = remember("msg-lang");
    if (l === "en" || l === "ta") setLang(l);
    try { setCanShareFiles(!!navigator.canShare?.({ files: [new File([""], "x.jpg", { type: "image/jpeg" })] })); } catch { /* no sharing */ }
  }, [autoOpen]);

  // Close with the Back gesture / Esc, and stop the page behind from scrolling.
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = prev; };
  }, [open]);

  const list = useMemo(
    () => templates.filter((t) => t.channels.includes(channel) && (lang === "all" || t.lang === lang) && (cat === "all" || t.category === cat)),
    [templates, channel, lang, cat],
  );
  const cats = useMemo(() => [...new Set(templates.filter((t) => t.channels.includes(channel)).map((t) => t.category))], [templates, channel]);

  // Re-fill the text whenever the template or channel changes.
  useEffect(() => {
    if (!picked) return;
    const t = picked.id === 0 ? { ...BLANK, lang: lang === "ta" ? "ta" : "en" } : picked;
    const m = compose(t, settings, vars, channel, origin);
    setText(m.text);
    setSubject(m.subject);
    setErr("");
  }, [picked, channel, settings, vars, origin, lang]);

  const d = intlDigits(phone);
  const gaps = picked ? missing([picked.title, channel === "sms" && picked.sms_body ? picked.sms_body : picked.body, picked.subject].join("\n"), vars) : [];
  const unfilled = [...text.matchAll(/\{([a-z_]+(?::[a-z_]+)?)\}/g)].map((m) => m[1]);

  function done(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
    router.refresh();
  }
  const note = (c: Channel, addr?: string) =>
    start(async () => {
      await recordMessage(leadId, c, picked && picked.id ? picked.name : null, addr).catch(() => null);
      done("Noted in the lead's history ✓");
    });

  function pickChannel(c: Channel) {
    setChannel(c);
    remember("msg-channel", c);
    if (picked && picked.id && !picked.channels.includes(c)) setPicked(null);
  }
  function pickLang(l: "en" | "ta" | "all") {
    setLang(l);
    if (l !== "all") remember("msg-lang", l);
  }

  const mailText = () => {
    const links = picked ? compose(picked.id === 0 ? BLANK : picked, settings, vars, "email", origin).links : [];
    return plain([text, ...links].join("\n\n"));
  };

  function openWhatsApp() {
    window.open(`https://wa.me/${d}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    note("whatsapp");
  }
  async function sharePhotos() {
    if (!picked) return;
    setErr("");
    try {
      const files = await Promise.all(
        picked.images.map(async (im, i) => {
          const r = await fetch(`/api/public/media/${im.id}`);
          const b = await r.blob();
          return new File([b], `photo-${i + 1}.${b.type.split("/")[1] || "jpg"}`, { type: b.type });
        }),
      );
      await navigator.clipboard?.writeText(text).catch(() => {});
      await navigator.share({ files, text });
      note("whatsapp");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setErr("Couldn't share the photos from this phone. Use Open WhatsApp – the photo link is in the message.");
    }
  }
  function openSms() {
    window.location.href = `sms:+${d}?&body=${encodeURIComponent(text)}`;
    note("sms");
  }
  function openMail() {
    const addr = to.trim();
    window.location.href = `mailto:${encodeURIComponent(addr)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailText())}`;
    note("email", addr || undefined);
  }
  function sendFromCrm() {
    setErr("");
    start(async () => {
      const r = await sendEmail({ leadId, to: to.trim(), subject, text, templateId: picked?.id || null });
      if (!r.ok) return setErr(r.error ?? "Email not sent.");
      done(`Email sent to ${to.trim()} ✓`);
      setPicked(null);
      setOpen(false);
    });
  }
  async function copy(rich: boolean) {
    setErr("");
    try {
      if (rich && "ClipboardItem" in window) {
        const html = emailHtml(text, picked, origin);
        await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([mailText()], { type: "text/plain" }) })]);
        setToast("Copied with photos – paste it into Gmail ✓");
      } else {
        await navigator.clipboard.writeText(channel === "email" ? mailText() : text);
        setToast("Copied ✓");
      }
      setTimeout(() => setToast(""), 3000);
    } catch {
      setErr("Couldn't copy on this phone. Select the text and copy it.");
    }
  }

  const tab = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${on ? "bg-brand-dark text-white" : "bg-white text-ink ring-1 ring-line"}`;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-bold text-white">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" /></svg>
        Send message
      </button>
      {toast && !open && <p role="status" className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm rounded-2xl bg-ink px-4 py-3 text-center text-sm font-semibold text-white shadow-xl md:bottom-6">{toast}</p>}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 md:items-center md:p-6" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Send message" className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-paper shadow-2xl md:rounded-3xl">
            {/* Top */}
            <div className="border-b border-line bg-white px-4 pb-3 pt-3">
              <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-line md:hidden" aria-hidden="true" />
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  {picked ? (
                    <button type="button" onClick={() => setPicked(null)} className="text-sm font-bold text-brand">← Templates</button>
                  ) : (
                    <p className="text-xs font-semibold text-muted">Send to {business}</p>
                  )}
                  <h2 className="truncate text-lg font-extrabold">{picked ? picked.name : "Choose a message"}</h2>
                </div>
                <button type="button" onClick={() => setOpen(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper text-lg" aria-label="Close">✕</button>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-paper p-1" role="tablist" aria-label="Send by">
                {CHANNELS.map((c) => (
                  <button key={c.id} type="button" role="tab" aria-selected={channel === c.id} onClick={() => pickChannel(c.id)}
                    className={`rounded-xl py-2 text-sm font-bold ${channel === c.id ? (c.id === "whatsapp" ? "bg-wa text-white" : "bg-brand text-white") : "text-muted"}`}>
                    {c.icon} {c.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4">
              {!picked ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={tab(lang === "all")} onClick={() => pickLang("all")}>All</button>
                    {LANGS.map((l) => <button key={l.id} type="button" className={tab(lang === l.id)} onClick={() => pickLang(l.id)}>{l.en}</button>)}
                  </div>
                  {cats.length > 1 && (
                    <div className="-mx-4 mt-2 overflow-x-auto px-4">
                      <div className="flex gap-2">
                        <button type="button" className={`${tab(cat === "all")} whitespace-nowrap`} onClick={() => setCat("all")}>Every topic</button>
                        {cats.map((c) => <button key={c} type="button" className={`${tab(cat === c)} whitespace-nowrap`} onClick={() => setCat(c)}>{c}</button>)}
                      </div>
                    </div>
                  )}
                  <ul className="mt-4 space-y-2">
                    {list.map((t) => (
                      <li key={t.id}>
                        <button type="button" onClick={() => setPicked(t)} className="flex w-full items-start gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-line hover:ring-2 hover:ring-brand">
                          {t.images[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={`/api/public/media/${t.images[0].id}`} alt="" className="h-14 w-14 shrink-0 rounded-xl bg-paper object-cover" />
                          ) : (
                            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-brand-soft text-xl" aria-hidden="true">{t.category === "Payment" ? "💰" : t.category === "Follow-up" ? "🔔" : t.category === "Software" ? "🧩" : "🌐"}</span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block font-bold">{t.name}</span>
                            <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{fill((t.title ? `${t.title} – ` : "") + (channel === "sms" && t.sms_body ? t.sms_body : t.body).slice(0, 160), vars).replace(/\*/g, "").replace(/\s+/g, " ")}</span>
                            <span className="mt-1 flex flex-wrap gap-1 text-[0.68rem] font-semibold text-muted">
                              <span className="rounded-full bg-paper px-2 py-0.5">{t.category}</span>
                              {t.lang === "ta" && <span className="rounded-full bg-paper px-2 py-0.5">தமிழ்</span>}
                              {t.images.length > 0 && <span className="rounded-full bg-paper px-2 py-0.5">📷 {t.images.length}</span>}
                              {t.link_url && <span className="rounded-full bg-paper px-2 py-0.5">🔗 link</span>}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                    <li>
                      <button type="button" onClick={() => setPicked(BLANK)} className="w-full rounded-2xl border border-dashed border-line p-3 text-left text-sm font-semibold text-muted">
                        ✍️ Write my own (just the usual greeting and sign-off)
                      </button>
                    </li>
                  </ul>
                  {list.length === 0 && <p className="mt-3 text-sm text-muted">No templates here for {CHANNELS.find((c) => c.id === channel)?.en}. Try another language or topic.</p>}
                  <Link href="/templates" className="mt-4 inline-block text-sm font-semibold text-brand underline">{canEdit ? "Add or change templates" : "See all templates"}</Link>
                </>
              ) : (
                <div className="space-y-3">
                  {gaps.length > 0 && (
                    <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      Not saved on this lead: <strong>{gaps.map(label).join(", ")}</strong>. Type it in the message below{gaps.some((g) => ["quoted", "deal", "meeting"].includes(g)) ? ", or add it with Edit on the lead" : ""}.
                    </p>
                  )}
                  {channel === "email" && (
                    <div className="space-y-2">
                      <label className="block"><span className="label">To</span>
                        <input type="email" value={to} onChange={(e) => setTo(e.target.value)} className="field" placeholder="customer@gmail.com" autoComplete="off" /></label>
                      <label className="block"><span className="label">Subject</span>
                        <input value={subject} onChange={(e) => setSubject(e.target.value)} className="field" /></label>
                    </div>
                  )}
                  <label className="block">
                    <span className="label">Message {channel === "sms" ? `· ${text.length} letters` : "· you can change anything"}</span>
                    <textarea value={text} onChange={(e) => setText(e.target.value)} rows={channel === "sms" ? 6 : 13} className="field font-[inherit] text-[0.95rem] leading-relaxed" />
                  </label>
                  {unfilled.length > 0 && <p className="text-sm font-semibold text-rose-700">Replace {unfilled.map((u) => `{${u}}`).join(", ")} before sending.</p>}
                  {picked.images.length > 0 && (
                    <div>
                      <p className="label">Photos</p>
                      <div className="flex gap-2 overflow-x-auto">
                        {picked.images.map((im) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={im.id} src={`/api/public/media/${im.id}`} alt={im.alt} className="h-20 w-28 shrink-0 rounded-xl bg-white object-cover ring-1 ring-line" />
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {channel === "email"
                          ? canSendEmail ? "These photos go inside the email." : "Mail apps can't take photos from a link: use “Copy with photos” and paste into Gmail, or the photo link is added at the end."
                          : "A link to these photos is in the message; WhatsApp shows the first photo as a preview."}
                      </p>
                    </div>
                  )}
                  {err && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{err}</p>}
                </div>
              )}
            </div>

            {/* Send buttons */}
            {picked && (
              <div className="space-y-2 border-t border-line bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
                {toast && <p role="status" className="text-center text-sm font-semibold text-emerald-700">{toast}</p>}
                {channel === "whatsapp" && (
                  <>
                    <button type="button" onClick={openWhatsApp} disabled={!text.trim()} className="flex w-full items-center justify-center gap-2 rounded-full bg-wa py-3 text-base font-bold text-white disabled:opacity-50">💬 Open WhatsApp to {phone}</button>
                    {picked.images.length > 0 && canShareFiles && (
                      <button type="button" onClick={sharePhotos} className="btn-ghost w-full py-2.5 text-sm">📷 Send the photos too (pick the chat; text is copied)</button>
                    )}
                  </>
                )}
                {channel === "sms" && <button type="button" onClick={openSms} disabled={!text.trim()} className="btn w-full py-3 text-base">✉️ Open Messages to {phone}</button>}
                {channel === "email" && (
                  canSendEmail ? (
                    <>
                      <button type="button" onClick={sendFromCrm} disabled={pending || !to.trim()} className="btn w-full py-3 text-base">{pending ? "Sending…" : "📧 Send email now"}</button>
                      <button type="button" onClick={openMail} className="btn-ghost w-full py-2.5 text-sm">Open in my mail app instead</button>
                    </>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={openMail} disabled={!text.trim()} className="btn py-3">📧 Open mail app</button>
                      <button type="button" onClick={() => copy(true)} className="btn-ghost py-3 text-sm">{picked.images.length ? "Copy with photos" : "Copy for Gmail"}</button>
                    </div>
                  )
                )}
                <button type="button" onClick={() => copy(false)} className="w-full py-1.5 text-sm font-semibold text-muted underline">Copy text</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
