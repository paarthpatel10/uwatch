import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "w-full rounded-md border border-line bg-ground/60 px-3 py-2 text-ink transition-colors placeholder:text-faint hover:border-faint focus:border-accent focus:outline-none aria-[invalid=true]:border-danger";

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
}

/** Label, control and message, wired together for screen readers. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId();
  const message = error ?? hint;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": message ? `${id}-message` : undefined })}
      {message && (
        <p id={`${id}-message`} className={cn("text-sm", error ? "text-danger" : "text-faint")}>
          {message}
        </p>
      )}
    </div>
  );
}
