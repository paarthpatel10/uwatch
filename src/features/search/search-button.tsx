"use client";

import { Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SearchDialog } from "./search-dialog";

export function SearchButton({ size, children }: { size?: "md" | "lg"; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="primary" size={size} onClick={() => setOpen(true)}>
        <Plus /> {children}
      </Button>
      <SearchDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
