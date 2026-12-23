import { Link } from "@tanstack/react-router";
import { ArrowRight, Loader2, Lock, type LucideIcon } from "lucide-react";

import type { RegistrySummary } from "@/lib/registry-summary";
import { cn } from "@/lib/utils";

export type RegistryCardState = "ready" | "loading" | "locked" | "error";

const TONE = {
  warn: "text-amber-600 dark:text-amber-400",
  bad: "text-destructive",
} as const;

/** Хянах самбар дээрх нэг эрхлэгчийн бүртгэлийн товч мэдээлэл; дарахад тухайн бүртгэл рүү орно. */
export function RegistryCard({
  to,
  code,
  title,
  icon: Icon,
  state,
  summary,
  className,
}: {
  to: "/equipment" | "/controllers" | "/rsl" | "/cam" | "/rcg" | "/gtr" | "/fas" | "/srv";
  code: string;
  title: string;
  icon: LucideIcon;
  state: RegistryCardState;
  summary: RegistrySummary | null;
  className?: string | undefined;
}) {
  return (
    <Link
      to={to}
      preload="render"
      className={cn(
        "group flex min-w-0 flex-col rounded-xl border bg-card p-5 shadow-sm transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight">{code}</p>
          <p className="truncate text-xs text-muted-foreground" title={title}>
            {title}
          </p>
        </div>
        <ArrowRight
          className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden
        />
      </div>

      {state === "ready" && summary ? (
        <>
          <p className="mt-4 text-3xl font-semibold tabular-nums leading-none">
            {summary.total.toLocaleString("mn-MN")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{summary.totalLabel}</p>
          <dl className="mt-4 space-y-1.5 border-t pt-3">
            {summary.lines.map((line) => (
              <div key={line.label} className="flex items-baseline justify-between gap-3">
                <dt className="text-xs text-muted-foreground">{line.label}</dt>
                <dd
                  className={cn(
                    "text-right text-sm font-medium tabular-nums",
                    line.tone && TONE[line.tone],
                  )}
                >
                  {line.value}
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <div className="mt-4 flex min-h-32 flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
          {state === "locked" ? (
            <>
              <Lock className="size-4" aria-hidden />
              Нэвтэрсний дараа харагдана
            </>
          ) : state === "error" ? (
            "Мэдээлэл ачаалж чадсангүй"
          ) : (
            <Loader2 className="size-5 animate-spin" aria-label="Ачаалж байна" />
          )}
        </div>
      )}
    </Link>
  );
}
