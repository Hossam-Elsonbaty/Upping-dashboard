import { OfferWizard } from "@/components/marketing/offers";
export default async function OfferDetailPage({ params }: PageProps<"/offers/[id]">) {
  const { id } = await params;
  return <OfferWizard id={id} />;
}
