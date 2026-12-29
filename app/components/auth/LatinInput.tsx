"use client";

import { useEffect, useId, useState, type ChangeEventHandler, type FocusEventHandler, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Keyboard } from "lucide-react";
import { NON_LATIN } from "@/lib/latinInput";

export function useLatinInput(onChange: ChangeEventHandler<HTMLInputElement>, onBlur?: FocusEventHandler<HTMLInputElement>) {
  const id = useId();
  const [warning, setWarning] = useState(false);
  const warningId = warning ? id : undefined;

  // کل ورودی نامعتبر رد می‌شود تا متن و انتخاب قبلی، حتی در فیلد رمز، دست‌نخورده بماند.
  function blockPersian(e: React.SyntheticEvent<HTMLInputElement>, text: string | null) {
    if (!text || !NON_LATIN.test(text)) return;
    e.preventDefault();
    setWarning(true);
  }

  const inputProps = {
    "aria-errormessage": warningId,
    onKeyDownCapture(e: React.KeyboardEvent<HTMLInputElement>) {
      if (!e.ctrlKey && !e.metaKey) blockPersian(e, e.key);
    },
    onBeforeInput(e: React.InputEvent<HTMLInputElement>) {
      blockPersian(e, e.data);
    },
    onPaste(e: React.ClipboardEvent<HTMLInputElement>) {
      blockPersian(e, e.clipboardData.getData("text/plain"));
    },
    onDrop(e: React.DragEvent<HTMLInputElement>) {
      blockPersian(e, e.dataTransfer.getData("text/plain"));
    },
    onChange(e: React.ChangeEvent<HTMLInputElement>) {
      // بعضی کیبوردهای گوشی درج را پیشاپیش قابل لغو نمی‌کنند.
      if (NON_LATIN.test(e.currentTarget.value)) {
        setWarning(true);
        return;
      }
      if (!(e.nativeEvent as InputEvent).inputType?.startsWith("delete")) setWarning(false);
      onChange(e);
    },
    onBlur(e: React.FocusEvent<HTMLInputElement>) {
      setWarning(false);
      onBlur?.(e);
    },
  };
  return { warningId, inputProps };
}

export function usePasswordInput(value: string, onChange: (value: string) => void) {
  const [shown, setShown] = useState(false);
  const input = useLatinInput((e) => onChange(e.currentTarget.value));
  useEffect(() => {
    if (!value) setShown(false);
  }, [value]);
  return { ...input, shown, toggle: () => setShown((v) => !v) };
}

export function KeyboardFeedback({ warningId, children }: { warningId?: string; children?: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false} mode="wait">
      {warningId ? (
        <motion.div
          key="keyboard"
          className="overflow-hidden"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.18, ease: "easeOut" }}
        >
          <p id={warningId} role="alert" dir="rtl" className="flex items-center gap-1.5 pt-1.5 text-xs leading-5 text-red-600">
            <Keyboard size={16} className="shrink-0" aria-hidden="true" />
            کیبورد را روی انگلیسی بگذارید.
          </p>
        </motion.div>
      ) : children}
    </AnimatePresence>
  );
}
