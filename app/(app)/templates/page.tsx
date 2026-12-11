import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getMessageSettings, getTemplates } from "@/lib/messages-server";
import { saveMessageSettings } from "@/app/message-actions";
import { CHANNELS, PLACEHOLDERS } from "@/lib/messages";
import { PageTitle } from "@/components/ui";
import { Flash } from "@/components/WebsiteUI";

export const metadata: Metadata = { title: "Message templates" };
export const dynamic = "force-dynamic";

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const user = await requireUser();
  const admin = user.role === "admin";
  const { saved, error } = await searchParams;
  const [templates, s] = await Promise.all([getTemplates(), getMessageSettings()]);
  const groups = [...new Set(templates.map((t) => t.category))];

  return (
    <div className="space-y-5">
      <PageTitle
        title="Message templates"
        sub="Ready-made WhatsApp, SMS and email messages. On a lead, tap Send message to use them."
        action={admin ? <Link href="/templates/new" className="btn shrink-0 py-2 text-sm">+ New</Link> : undefined}
      />
      <Flash saved={saved} error={error} />

      {groups.map((g) => (
        <section key={g}>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{g}</h2>
          <ul className="card divide-y divide-line overflow-hidden">
            {templates.filter((t) => t.category === g).map((t) => {
              const row = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-bold">
                      {t.name}
                      {!t.active && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.68rem] font-semibold text-muted">Hidden</span>}
                      {t.lang === "ta" && <span className="rounded-full bg-paper px-2 py-0.5 text-[0.68rem] font-semibold text-muted">தமிழ்</span>}
                    </span>
                    <span className="mt-0.5 line-clamp-1 block text-sm text-muted">{t.body.replace(/\*/g, "")}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-sm" aria-label={`Channels: ${t.channels.join(", ")}`}>
                    {CHANNELS.filter((c) => t.channels.includes(c.id)).map((c) => <span key={c.id} title={c.en}>{c.icon}</span>)}
                    {t.images.length > 0 && <span className="ml-1 text-xs font-semibold text-muted">📷{t.images.length}</span>}
                  </span>
                </>
              );
              return (
                <li key={t.id}>
                  {admin ? (
                    <Link href={`/templates/${t.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper">{row}<span className="text-muted">→</span></Link>
                  ) : (
                    <div className="flex items-center gap-3 px-4 py-3">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section id="common" className="card scroll-mt-20 space-y-4 p-5">
        <div>
          <h2 className="text-lg font-extrabold">Same in every message</h2>
          <p className="mt-1 text-sm text-muted">The greeting goes on top and the sign-off at the bottom of every template (each template can switch them off).</p>
        </div>
        {admin ? (
          <form action={saveMessageSettings} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="label">Greeting (English)</span><textarea name="msg_header_en" defaultValue={s.msg_header_en} rows={3} className="field" /></label>
              <label className="block"><span className="label">Greeting (Tamil)</span><textarea name="msg_header_ta" defaultValue={s.msg_header_ta} rows={3} className="field" /></label>
              <label className="block"><span className="label">Sign-off (English)</span><textarea name="msg_footer_en" defaultValue={s.msg_footer_en} rows={5} className="field" /></label>
              <label className="block"><span className="label">Sign-off (Tamil)</span><textarea name="msg_footer_ta" defaultValue={s.msg_footer_ta} rows={5} className="field" /></label>
              <label className="block"><span className="label">Business phone · {"{my_phone}"}</span><input name="msg_business_phone" defaultValue={s.msg_business_phone} className="field" /></label>
              <label className="block"><span className="label">Website · {"{website}"}</span><input name="msg_website" defaultValue={s.msg_website} className="field" /></label>
              <label className="block"><span className="label">When the contact name is empty (English)</span><input name="msg_name_fallback_en" defaultValue={s.msg_name_fallback_en} className="field" /></label>
              <label className="block"><span className="label">When the contact name is empty (Tamil)</span><input name="msg_name_fallback_ta" defaultValue={s.msg_name_fallback_ta} className="field" /></label>
            </div>
            <button className="btn">Save greeting &amp; sign-off</button>
          </form>
        ) : (
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <p className="whitespace-pre-line rounded-xl bg-paper p-3">{s.msg_header_en}</p>
            <p className="whitespace-pre-line rounded-xl bg-paper p-3">{s.msg_footer_en}</p>
          </div>
        )}
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-brand">Words in {"{braces}"} are filled in for each lead</summary>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {PLACEHOLDERS.map((p) => <li key={p.key}><code className="rounded bg-paper px-1.5 py-0.5 text-xs">{`{${p.key}}`}</code> {p.en}</li>)}
          </ul>
          <p className="mt-2 text-muted">Prices and delivery times come from Website → Packages, and {"{offer}"} from the festival offer running today, so they stay the same as the website. Put a word between *stars* to make it bold in WhatsApp.</p>
        </details>
      </section>
    </div>
  );
}
