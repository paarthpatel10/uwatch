"use client";

import { PenLine } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { editManualTitleAction } from "@/features/library/actions";
import type { LibraryItem } from "@/services/library/types";
import { ManualTitleForm, titleFromItem } from "./manual-title-form";

export function EditTitleDialog({ item }: { item: LibraryItem }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          <PenLine /> Edit details
        </Button>
      </DialogTrigger>
      <DialogContent title={`Edit ${item.title}`} className="max-w-2xl">
        <ManualTitleForm
          initial={titleFromItem(item)}
          submitLabel="Save changes"
          cancelLabel="Cancel"
          onCancel={() => setOpen(false)}
          onSave={async (input) => {
            const result = await editManualTitleAction(item.mediaId, input);
            if (result.ok) {
              setOpen(false);
              toast.success("Changes saved");
            }
            return result;
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
