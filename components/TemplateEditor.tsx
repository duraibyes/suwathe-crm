"use client";

import { useRef, useState } from "react";
import { saveTemplate } from "@/app/message-actions";
import { uploadPhoto } from "@/components/BlogPhotos";
import {
  CHANNELS, LANGS, PLACEHOLDERS, compose, emailHtml,
  type Channel, type MessageSettings, type MessageTemplate, type TemplateImage, type Vars,
} from "@/lib/messages";

type Key = "title" | "body" | "sms_body" | "subject";

export default function TemplateEditor({
  template, settings, sample, origin, categories,
}: { template: MessageTemplate; settings: MessageSettings; sample: Vars; origin: string; categories: string[] }) {
  const [t, setT] = useState(template);
  const [images, setImages] = useState<TemplateImage[]>(template.images);
  const [view, setView] = useState<Channel>("whatsapp");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const focus = useRef<{ key: Key; el: HTMLInputElement | HTMLTextAreaElement } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const set = <K extends keyof MessageTemplate>(k: K, v: MessageTemplate[K]) => setT((x) => ({ ...x, [k]: v }));
  const track = (key: Key) => ({ onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => (focus.current = { key, el: e.currentTarget }) });

  function insert(token: string) {
    const f = focus.current ?? { key: "body" as Key, el: null as unknown as HTMLTextAreaElement };
    const cur = t[f.key];
    const at = f.el?.selectionStart ?? cur.length;
    const end = f.el?.selectionEnd ?? at;
    const next = cur.slice(0, at) + `{${token}}` + cur.slice(end);
    set(f.key, next);
    requestAnimationFrame(() => {
      if (!f.el) return;
      f.el.focus();
      const pos = at + token.length + 2;
      f.el.setSelectionRange(pos, pos);
    });
  }

  async function addPhotos(files: FileList) {
    const list = [...files].filter((x) => x.type.startsWith("image/"));
    setErr("");
    for (const [i, file] of list.entries()) {
      setBusy(`Uploading ${i + 1} of ${list.length}…`);
      try {
        const id = await uploadPhoto(file);
        setImages((p) => [...p, { id, alt: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") }]);
      } catch (e) {
        setErr(`${file.name}: ${(e as Error).message}`);
      }
    }
    setBusy("");
    if (fileInput.current) fileInput.current.value = "";
  }
  const move = (i: number, d: number) => setImages((p) => { const j = i + d; if (j < 0 || j >= p.length) return p; const n = [...p]; [n[i], n[j]] = [n[j], n[i]]; return n; });

  const live = { ...t, images };
  const preview = compose(live, settings, sample, view, origin);

  return (
    <form action={saveTemplate} className="grid gap-5 lg:grid-cols-[1fr_22rem]">
      <input type="hidden" name="id" value={t.id || ""} />
      <input type="hidden" name="images" value={JSON.stringify(images)} />

      <div className="space-y-5">
        <section className="card space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2"><span className="label">Template name (only you see this) *</span>
              <input name="name" value={t.name} onChange={(e) => set("name", e.target.value)} required maxLength={120} className="field" placeholder="e.g. Website – introduction" /></label>
            <label className="block"><span className="label">Topic</span>
              <input name="category" value={t.category} onChange={(e) => set("category", e.target.value)} list="cats" className="field" />
              <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></label>
            <label className="block"><span className="label">Language</span>
              <select name="lang" value={t.lang} onChange={(e) => set("lang", e.target.value)} className="field">
                {LANGS.map((l) => <option key={l.id} value={l.id}>{l.en}</option>)}
              </select></label>
          </div>
          <fieldset>
            <legend className="label">Use it for</legend>
            <div className="flex flex-wrap gap-4 text-sm font-semibold">
              {CHANNELS.map((c) => (
                <label key={c.id} className="flex items-center gap-2">
                  <input type="checkbox" name={`ch_${c.id}`} checked={t.channels.includes(c.id)} className="h-4 w-4"
                    onChange={(e) => set("channels", e.target.checked ? [...t.channels, c.id] : t.channels.filter((x) => x !== c.id))} />
                  {c.icon} {c.en}
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-extrabold">Message</h2>
          <div>
            <p className="label">Tap to add a detail where the cursor is</p>
            <div className="flex flex-wrap gap-1.5">
              {PLACEHOLDERS.map((p) => (
                <button key={p.key} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(p.key)}
                  className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">{p.en}</button>
              ))}
            </div>
          </div>
          <label className="block"><span className="label">Email subject</span>
            <input name="subject" value={t.subject} onChange={(e) => set("subject", e.target.value)} {...track("subject")} maxLength={200} className="field" placeholder="Website for {business} – Suwathe Tech Solutions" /></label>
          <label className="block"><span className="label">Title (bold, on top)</span>
            <input name="title" value={t.title} onChange={(e) => set("title", e.target.value)} {...track("title")} maxLength={200} className="field" placeholder="A website for {business}" /></label>
          <label className="block"><span className="label">Text *</span>
            <textarea name="body" value={t.body} onChange={(e) => set("body", e.target.value)} {...track("body")} rows={14} required className="field leading-relaxed" /></label>
          <p className="-mt-2 text-xs text-muted">*Stars* make a word bold in WhatsApp and email. Start lines with • or ✅ for a list.</p>
          <label className="block"><span className="label">Short version for SMS (optional)</span>
            <textarea name="sms_body" value={t.sms_body} onChange={(e) => set("sms_body", e.target.value)} {...track("sms_body")} rows={3} maxLength={1000} className="field" placeholder="Leave empty to send the full text by SMS" /></label>
          <p className="-mt-2 text-xs text-muted">{t.sms_body ? `${t.sms_body.length} letters. One SMS holds about 160 English letters (70 in Tamil).` : "SMS with the full text can become several SMS."}</p>
          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <label className="block"><span className="label">Link (demo, brochure…)</span>
              <input name="link_url" type="url" value={t.link_url} onChange={(e) => set("link_url", e.target.value)} className="field" placeholder="https://suwathetechsolutions.com/demos/" /></label>
            <label className="block"><span className="label">Link text</span>
              <input name="link_label" value={t.link_label} onChange={(e) => set("link_label", e.target.value)} maxLength={80} className="field" placeholder="See sample websites" /></label>
          </div>
        </section>

        <section className="card space-y-3 p-5">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold">Photos</h2>
              <p className="text-xs text-muted">Shown inside emails. In WhatsApp and SMS a link to a photo page is added, and WhatsApp shows the first photo as a preview.</p>
            </div>
            <span className="text-xs font-semibold text-muted">{images.length}/12</span>
          </div>
          <button type="button" onClick={() => fileInput.current?.click()} disabled={!!busy || images.length >= 12} className="btn-ghost w-full py-3">
            {busy || "+ Add photos"}
          </button>
          <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && addPhotos(e.target.files)} />
          {err && <p role="alert" className="text-sm font-semibold text-rose-700">{err}</p>}
          {images.length > 0 && (
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((im, i) => (
                <li key={im.id} className="overflow-hidden rounded-xl bg-white ring-1 ring-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/public/media/${im.id}`} alt="" className="aspect-[4/3] w-full bg-paper object-cover" />
                  <div className="space-y-1.5 p-2">
                    <input value={im.alt} onChange={(e) => setImages((p) => p.map((x, n) => (n === i ? { ...x, alt: e.target.value } : x)))} maxLength={200}
                      className="field !py-1 text-xs" placeholder="What's in the photo" aria-label={`Photo ${i + 1} description`} />
                    <div className="flex gap-1 text-xs font-semibold">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded px-2 py-0.5 ring-1 ring-line disabled:opacity-30" aria-label="Move earlier">←</button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} className="rounded px-2 py-0.5 ring-1 ring-line disabled:opacity-30" aria-label="Move later">→</button>
                      <button type="button" onClick={() => setImages((p) => p.filter((x) => x.id !== im.id))} className="ml-auto text-rose-700">Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card space-y-3 p-5 text-sm font-semibold">
          <label className="flex items-center gap-2"><input type="checkbox" name="use_header" checked={t.use_header} onChange={(e) => set("use_header", e.target.checked)} className="h-4 w-4" /> Add the usual greeting on top</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="use_footer" checked={t.use_footer} onChange={(e) => set("use_footer", e.target.checked)} className="h-4 w-4" /> Add the usual sign-off at the bottom</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="active" checked={t.active} onChange={(e) => set("active", e.target.checked)} className="h-4 w-4" /> Show when sending</label>
          <label className="flex items-center gap-2 font-normal"><span className="font-semibold">Order in the list</span>
            <input name="sort" inputMode="numeric" value={t.sort} onChange={(e) => set("sort", parseInt(e.target.value.replace(/\D/g, ""), 10) || 0)} className="field w-24 !py-1.5" /></label>
        </section>

        <button className="btn sticky bottom-20 z-10 w-full py-3.5 text-base shadow-lg shadow-brand/25 md:bottom-4" disabled={!!busy}>Save template</button>
      </div>

      {/* Preview */}
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold">Preview</h2>
            <span className="text-xs text-muted">sample lead: Ravi, Sri Murugan Stores</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-paper p-1">
            {CHANNELS.map((c) => (
              <button key={c.id} type="button" onClick={() => setView(c.id)} className={`rounded-lg py-1.5 text-xs font-bold ${view === c.id ? "bg-white shadow" : "text-muted"}`}>{c.en}</button>
            ))}
          </div>
          {view === "email" ? (
            <div className="mt-3">
              <p className="text-xs text-muted">Subject: <strong className="text-ink">{preview.subject}</strong></p>
              <iframe title="Email preview" srcDoc={emailHtml(preview.text, live, origin)} sandbox="" className="mt-2 h-[32rem] w-full rounded-xl bg-white ring-1 ring-line" />
            </div>
          ) : (
            <div className={`mt-3 rounded-2xl p-3 ${view === "whatsapp" ? "bg-[#efe7dd]" : "bg-slate-100"}`}>
              <div className={`ml-auto max-w-[95%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-[0.9rem] leading-relaxed shadow-sm ${view === "whatsapp" ? "bg-[#d9fdd3]" : "bg-brand text-white"}`}>
                {view === "whatsapp"
                  ? preview.text.split(/(\*[^*\n]+\*)/g).map((p, i) => (/^\*[^*\n]+\*$/.test(p) ? <strong key={i}>{p.slice(1, -1)}</strong> : p))
                  : preview.text}
              </div>
              {view === "sms" && <p className="mt-2 text-right text-xs text-muted">{preview.text.length} letters</p>}
            </div>
          )}
        </div>
      </aside>
    </form>
  );
}
