import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { one } from "@/lib/db";
import { businessVars, getMessageSettings, siteOrigin } from "@/lib/messages-server";
import { fill, intlDigits, type MessageTemplate } from "@/lib/messages";

// Public page with a template's title, photos and text. WhatsApp and SMS
// messages link here because photos can't travel inside a link message;
// WhatsApp shows the first photo as the link preview. No lead details here.

export const dynamic = "force-dynamic";

const load = cache(async (raw: string) => {
  const id = /^\d{1,9}$/.test(raw) ? Number(raw) : 0;
  if (!id) return null;
  const t = await one<MessageTemplate>("SELECT * FROM message_templates WHERE id = $1 AND active AND jsonb_array_length(images) > 0", [id]);
  if (!t) return null;
  const settings = await getMessageSettings();
  const v = { ...(await businessVars(settings)), business: t.lang === "ta" ? "உங்கள் நிறுவனம்" : "your business", name: "", me: "", interest: "website" };
  // Lead-only details ({quoted}, {meeting}…) aren't known here, so lines with them are left out.
  const clean = (s: string) => fill(s, v).split("\n").filter((l) => !/\{[a-z_:]+\}/.test(l)).join("\n").trim();
  return { t, settings, title: clean(t.title || t.name), body: clean(t.body), origin: await siteOrigin() };
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const d = await load((await params).id);
  if (!d) return { title: { absolute: "Suwathe Tech Solutions" } };
  const description = d.body.replace(/\*/g, "").replace(/\s+/g, " ").slice(0, 160);
  const image = `${d.origin}/api/public/media/${d.t.images[0].id}`;
  return {
    title: { absolute: `${d.title} · Suwathe Tech Solutions` },
    description,
    robots: { index: false, follow: false },
    openGraph: { title: d.title, description, images: [{ url: image, alt: d.t.images[0].alt }], siteName: "Suwathe Tech Solutions", type: "website" },
    twitter: { card: "summary_large_image", title: d.title, description, images: [image] },
  };
}

const Bold = ({ text }: { text: string }) => <>{text.split(/(\*[^*\n]+\*)/g).map((p, i) => (/^\*[^*\n]+\*$/.test(p) ? <strong key={i}>{p.slice(1, -1)}</strong> : p))}</>;

export default async function PhotoPage({ params }: { params: Promise<{ id: string }> }) {
  const d = await load((await params).id);
  if (!d) notFound();
  const { t, settings } = d;
  const ta = t.lang === "ta";
  const wa = intlDigits(settings.msg_business_phone);
  const hello = encodeURIComponent(`[Suwathe Tech] ${ta ? "வணக்கம், இதைப் பற்றி பேச வேண்டும்:" : "Hi, I'd like to know more about:"} ${d.title}`);

  return (
    <div className="min-h-dvh bg-paper">
      <header className="bg-brand-dark text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-2.5 px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.png" alt="" className="h-8 w-8 rounded-lg bg-white p-1" />
          <span className="font-extrabold tracking-wide">Suwathe Tech Solutions</span>
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-5 px-4 pb-16 pt-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{d.title}</h1>
        <div className="space-y-3">
          {t.images.map((im, i) => (
            <figure key={im.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/public/media/${im.id}`} alt={im.alt} loading={i ? "lazy" : "eager"} className="w-full rounded-2xl bg-white ring-1 ring-line" />
            </figure>
          ))}
        </div>
        {d.body && (
          <div className="card space-y-3 p-5 text-[1.02rem] leading-relaxed">
            {d.body.split(/\n{2,}/).map((b, i) => <p key={i} className="whitespace-pre-line"><Bold text={b} /></p>)}
          </div>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          {t.link_url && <a href={t.link_url} className="btn flex-1 py-3.5">{t.link_label || (ta ? "மேலும் பார்க்க" : "See more")}</a>}
          <a href={`https://wa.me/${wa}?text=${hello}`} className="flex flex-1 items-center justify-center rounded-full bg-wa px-5 py-3.5 font-bold text-white">
            {ta ? "வாட்ஸ்அப்பில் பேச" : "Chat on WhatsApp"}
          </a>
        </div>
        <p className="text-center text-sm text-muted">📞 {settings.msg_business_phone} · 🌐 <a href={`https://${settings.msg_website.replace(/^https?:\/\//, "")}`} className="underline">{settings.msg_website}</a></p>
      </main>
    </div>
  );
}
