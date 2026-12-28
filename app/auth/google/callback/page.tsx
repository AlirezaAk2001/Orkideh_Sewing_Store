"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../../../lib/context";
import toast from "react-hot-toast";
import { markSignupVerified, takeSignupVerified } from "../../../../lib/redirect";
import { useLoginRedirect } from "@/app/components/auth/useLoginRedirect";
import { SignupSteps } from "@/app/components/auth/VerifyParts";
import { AuthCard } from "@/app/components/auth/AuthUI";
import { rememberLock } from "@/app/components/auth/LoginLock";
import PageLoader from "@/app/components/PageLoader";

function GoogleCallbackContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { login } = useAuth();
    const { signupComplete, redirectAfterLogin } = useLoginRedirect();
    const exchanged = useRef(false);

    useEffect(() => {
        if (exchanged.current) return;
        exchanged.current = true;

        const fromVerification = takeSignupVerified("google");
        const code = searchParams.get("code");
        if (!code) {
            if (fromVerification) markSignupVerified();
            toast.error("خطا در ورود با گوگل");
            router.push("/auth");
            return;
        }

        const exchange = async () => {
            try {
                const res = await fetch("/api/auth/google-callback", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ code }),
                });
                const data = await res.json();
                if (data?.code === "LOGIN_LOCKED" && data.ticket) {
                    rememberLock(data.ticket);
                    router.replace("/auth");
                    return;
                }

                if (!res.ok || !data?.user?.id || typeof data.token !== "string" || !data.token) {
                    throw new Error(data?.error || "خطا در ورود با گوگل");
                }

                rememberLock();
                login(data.user, data.token);
                redirectAfterLogin(data.user.name, data.user.role, { fromVerification, firstLogin: data.firstLogin });
            } catch (err) {
                if (fromVerification) markSignupVerified();
                toast.error(err.message || "خطا در ورود با گوگل");
                router.push("/auth");
            }
        };

        exchange();
    }, [login, redirectAfterLogin, router, searchParams]);

    if (signupComplete) {
        return (
            <div className="grid min-h-dvh place-items-center px-4">
                <AuthCard>
                    <SignupSteps current="complete" />
                    <p role="status" className="text-center font-semibold">ورود موفق</p>
                </AuthCard>
            </div>
        );
    }
    return <PageLoader className="min-h-screen" label="در حال ورود با گوگل..." />;
}

// useSearchParams باید داخل Suspense باشد، وگرنه build این صفحه شکست می‌خورد
export default function GoogleCallback() {
    return (
        <Suspense fallback={<PageLoader className="min-h-screen" label="در حال ورود با گوگل..." />}>
            <GoogleCallbackContent />
        </Suspense>
    );
}
