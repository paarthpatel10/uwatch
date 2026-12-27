"use client";

import { EmptyState } from "@/components/section";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="px-4 pt-6 md:px-8">
      <EmptyState title="This page didn't load" body="Your library is safe. Try again, and check the terminal running the app if it keeps happening.">
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
      </EmptyState>
    </div>
  );
}
