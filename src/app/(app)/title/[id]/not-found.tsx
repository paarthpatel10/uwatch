import Link from "next/link";
import { EmptyState } from "@/components/section";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="px-4 pt-6 md:px-8">
      <EmptyState title="That title isn't in your library" body="It may have been removed, or the link may be wrong.">
        <Button asChild>
          <Link href="/library">Open library</Link>
        </Button>
      </EmptyState>
    </div>
  );
}
