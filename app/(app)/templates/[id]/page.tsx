import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { businessVars, getMessageSettings, getTemplates, siteOrigin } from "@/lib/messages-server";
import { deleteTemplate } from "@/app/message-actions";
import TemplateEditor from "@/components/TemplateEditor";
import { PageTitle } from "@/components/ui";
import { Flash } from "@/components/WebsiteUI";
import type { MessageTemplate } from "@/lib/messages";

export const metadata: Metadata = { title: "Edit template" };
export const dynamic = "force-dynamic";

const NEW: MessageTemplate = {
  id: 0, name: "", category: "Website", lang: "en", channels: ["whatsapp", "sms", "email"], subject: "", title: "", body: "",
  sms_body: "", images: [], link_url: "", link_label: "", use_header: true, use_footer: true, active: true, sort: 100,
};

export default async function TemplatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireAdmin();
  const { id } = await params;
  const { error } = await searchParams;
  const [all, settings, origin] = await Promise.all([getTemplates(), getMessageSettings(), siteOrigin()]);
  const t = id === "new" ? NEW : all.find((x) => x.id === parseInt(id, 10));
  if (!t) notFound();
  // A pretend lead, so the preview shows real-looking text.
  const sample = {
    ...(await businessVars(settings)),
    name: "Ravi", business: "Sri Murugan Stores", area: "Anna Nagar", interest: "Business website", me: user.name.split(" ")[0],
    quoted: "₹17,999", deal: "₹17,999", balance: "₹9,000", meeting: "15 Dec, 11:00 am", follow_up: "Mon, 15 Dec",
  };

  return (
    <div className="space-y-5">
      <Link href="/templates" className="text-sm font-bold text-brand">← All templates</Link>
      <PageTitle title={t.id ? t.name : "New template"} sub="What you write here is filled in with each lead's details when you send it" />
      <Flash error={error} />
      <TemplateEditor template={t} settings={settings} sample={sample} origin={origin} categories={[...new Set(["Website", "Software", "Follow-up", "Payment", "General", ...all.map((x) => x.category)])]} />
      {t.id > 0 && (
        <form action={deleteTemplate} className="card flex flex-wrap items-center gap-3 p-4 text-sm">
          <input type="hidden" name="id" value={t.id} />
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" name="confirm" value="yes" required /> Yes, delete this template</label>
          <button className="ml-auto font-bold text-rose-700">Delete</button>
          <p className="w-full text-xs text-muted">To stop using it for a while, untick &ldquo;Show when sending&rdquo; instead.</p>
        </form>
      )}
    </div>
  );
}
