import { TipsLink } from "@/components/layout/SupportBar";

export function SectionHeading({
  title,
  children,
  className = "",
  as: Heading = "h1",
}: {
  title: string;
  as?: "h1" | "h2";
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2">
        <Heading className="min-w-0 text-xl font-semibold tracking-tight text-white md:text-3xl">{title}</Heading>
        <TipsLink compact />
      </div>
      {children ? (
        <p className="mt-1 text-xs leading-snug text-white/70 md:mt-2 md:text-[13px] md:leading-5">{children}</p>
      ) : null}
    </div>
  );
}
