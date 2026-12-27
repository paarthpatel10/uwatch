import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props {
  title: string;
  href?: string;
  linkLabel?: string;
  className?: string;
  children: ReactNode;
}

export function Section({ title, href, linkLabel, className, children }: Props) {
  return (
    <section className={cn("min-w-0", className)}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="heading-face text-2xl">{title}</h2>
        {href && (
          <Link href={href} className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
            {linkLabel}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function PageHeader({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 px-4 pt-4 pb-6 md:px-8">
      <div>
        <h1 className="title-face text-5xl">{title}</h1>
        {note && <p className="mt-2.5 max-w-prose text-muted">{note}</p>}
      </div>
      {children}
    </div>
  );
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line/70 bg-surface px-6 py-14 text-center">
      <h2 className="heading-face text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{body}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
