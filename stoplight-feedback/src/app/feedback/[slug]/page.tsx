import { notFound } from "next/navigation";
import { LiveFormPage } from "@/components/feedback/LiveForm";
import { getFormBySlug } from "@/lib/forms/server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const form = await getFormBySlug(slug).catch(() => null);
  return { title: form && !form.archived ? form.title : "Share your feedback", robots: { index: false, follow: false } };
}

/** One form, at its own address: /feedback/<slug>. Each form gets its own link and QR code. */
export default async function OneFeedbackForm({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const form = await getFormBySlug(slug).catch(() => null);
  if (!form) notFound();
  return <LiveFormPage slug={slug} form={form} />;
}
