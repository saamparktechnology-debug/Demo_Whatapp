import Image from "next/image";
import { cn } from "@/lib/utils";
import { withBasePath } from "@/lib/base-path";

interface BrandLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  priority?: boolean;
}

const sizeMap = {
  sm: { img: 28, text: "text-sm", sub: "text-[10px]" },
  md: { img: 36, text: "text-base", sub: "text-xs" },
  lg: { img: 48, text: "text-lg", sub: "text-xs" },
  xl: { img: 64, text: "text-xl", sub: "text-sm" },
};

export function BrandLogo({
  className,
  size = "md",
  showText = false,
  priority = false,
}: BrandLogoProps) {
  const config = sizeMap[size];

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-transparent">
        <Image
          src={withBasePath("/logo.png")}
          alt="SAAMPARK Logo"
          width={config.img}
          height={config.img}
          priority={priority}
          style={{ width: "auto", height: "auto" }}
          className="object-contain transition-transform duration-200 hover:scale-105"
        />
      </div>
      {showText && (
        <div className="flex flex-col leading-tight">
          <span className={cn("font-bold tracking-tight text-foreground", config.text)}>
            SAAMPARK
          </span>
          <span className={cn("font-medium text-emerald-500 dark:text-emerald-400", config.sub)}>
            WhatsApp Panel
          </span>
        </div>
      )}
    </div>
  );
}
