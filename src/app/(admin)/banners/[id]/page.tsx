import { BannerEditor } from "@/components/marketing/banners";
export default async function BannerDetailPage({ params }: PageProps<"/banners/[id]">) {
  const { id } = await params;
  return <BannerEditor id={id} />;
}
