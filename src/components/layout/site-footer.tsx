import { cn } from "@/lib/utils";

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        "shrink-0 border-t border-border/60 bg-background/80 px-4 py-2 text-center text-xs text-muted-foreground backdrop-blur-sm",
        className,
      )}
    >
      Designed and Developed by{" "}
      <span className="font-semibold text-foreground">
        Saampark Technology and Research Private Limited
      </span>
    </footer>
  );
}
