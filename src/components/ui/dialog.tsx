"use client";

import { X } from "lucide-react";
import { Dialog as Primitive } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

export function DialogContent({
  title,
  description,
  hideTitle,
  className,
  children,
}: {
  title: string;
  description?: string;
  hideTitle?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="fixed inset-0 z-50 bg-[#05070f]/75" />
      <Primitive.Content
        className={cn(
          "pop fixed inset-x-3 top-[8vh] z-50 mx-auto max-h-[84vh] max-w-lg overflow-y-auto rounded-xl border border-line bg-surface p-6 shadow-2xl shadow-black/50 outline-none",
          className,
        )}
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <div className={hideTitle ? "sr-only" : "mb-5 pr-10"}>
          <Primitive.Title className="heading-face text-2xl">{title}</Primitive.Title>
          {description && <Primitive.Description className="mt-1.5 text-muted">{description}</Primitive.Description>}
        </div>
        {!hideTitle && (
          <Primitive.Close className="absolute top-4 right-4 grid size-9 place-items-center rounded-md text-muted hover:bg-raised hover:text-ink">
            <X className="size-4" />
            <span className="sr-only">Close</span>
          </Primitive.Close>
        )}
        {children}
      </Primitive.Content>
    </Primitive.Portal>
  );
}
