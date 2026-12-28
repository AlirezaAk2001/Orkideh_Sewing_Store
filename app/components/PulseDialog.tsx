"use client";

import { useRef } from "react";
import Dialog, { type DialogProps } from "@mui/material/Dialog";
import { pulseDialog } from "@/lib/motion";
import "./dialog-pulse.css";

type PulseDialogProps = Omit<DialogProps, "onClose" | "onBackdropClick"> & {
  onEscape?: () => void;
};

// کلیک روی پس‌زمینه فقط روی خود پنجره بازخورد می‌دهد. دکمه‌های داخل پنجره مسئول بستن آن هستند.
export default function PulseDialog({ PaperProps, onEscape, ...props }: PulseDialogProps) {
  const paper = useRef<HTMLDivElement>(null);
  return (
    <Dialog
      {...props}
      PaperProps={{ ...PaperProps, ref: paper }}
      onClose={(_, reason) => {
        if (reason === "backdropClick") pulseDialog(paper.current);
        else if (reason === "escapeKeyDown") onEscape?.();
      }}
    />
  );
}
