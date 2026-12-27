"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { clearSamplesAction, loadSamplesAction } from "./actions";

export function SampleBanner() {
  const [pending, start] = useTransition();
  return (
    <aside className="mx-4 mt-14 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line bg-surface px-4 py-3 text-sm md:mx-8">
      <p className="text-muted">
        <span className="font-medium text-ink">You&apos;re looking at sample data.</span> The titles are real, the
        viewing history is made up.
      </p>
      <Button
        size="sm"
        className="ml-auto"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await clearSamplesAction();
            if (result.ok) toast.success("Sample data removed. Titles you added are still here.");
            else toast.error(result.message);
          })
        }
      >
        {pending ? "Removing…" : "Remove sample data"}
      </Button>
    </aside>
  );
}

export function LoadSamplesButton() {
  const [pending, start] = useTransition();
  return (
    <Button
      size="lg"
      variant="glass"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await loadSamplesAction();
          if (!result.ok) toast.error(result.message);
        })
      }
    >
      {pending ? "Loading…" : "Look around with sample data"}
    </Button>
  );
}
