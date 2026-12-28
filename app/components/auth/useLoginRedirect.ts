"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { takeRedirect } from "@/lib/redirect";

const COMPLETION_MS = 1200;

// فقط بعد از تأیید ایمیل، فرصت دیدن تیک سوم را پیش از رفتن به مقصد می‌دهیم.
export function useLoginRedirect() {
  const router = useRouter();
  const [completion, setCompletion] = useState<{ path: string; greeting?: string } | null>(null);

  useEffect(() => {
    if (!completion) return;
    const timer = setTimeout(() => {
      if (completion.greeting) toast.success(completion.greeting, { position: "top-center" });
      router.replace(completion.path);
    }, COMPLETION_MS);
    return () => clearTimeout(timer);
  }, [completion, router]);

  function redirectAfterLogin(name: string, role: string, { fromVerification, firstLogin }: { fromVerification: boolean; firstLogin: boolean }) {
    const target = takeRedirect();
    const path = target || (role === "admin" ? "/admin" : "/profile");
    const showWelcome = role === "admin" || firstLogin;
    const greeting = target && showWelcome ? `خوش آمدید ${name} عزیز 🎉` : undefined;
    if (!target && showWelcome) sessionStorage.setItem("welcomeMessage", name);
    else sessionStorage.removeItem("welcomeMessage");
    if (fromVerification) {
      setCompletion({ path, greeting });
      return;
    }
    if (greeting) toast.success(greeting, { position: "top-center" });
    router.push(path);
  }

  return { signupComplete: !!completion, redirectAfterLogin };
}
