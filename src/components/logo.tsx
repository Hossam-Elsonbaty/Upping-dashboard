import Image from "next/image";

// TODO Use the original vector artwork when available.
export function Logo({ compact, variant = "beige", src }: {
  compact?: boolean;
  variant?: "green" | "beige" | "gold";
  src?: string | null;
}) {
  if (compact) return <Image unoptimized src="/images/brand/leaf.png" width={28} height={36} alt="Upping" />;
  const base = "/images/brand/" + variant;
  return (
    <picture dir="ltr">
      {!src && <source type="image/webp" srcSet={base + "-360.webp 1x, " + base + "-720.webp 2x"} />}
      <Image unoptimized loading="eager" src={src || base + "-360.png"} width={104} height={47} className="h-auto object-contain" alt="Upping" />
    </picture>
  );
}
