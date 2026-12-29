import { AtSign, Check, ShieldCheck, Sparkles } from "lucide-react";
import type { evaluatePassword } from "@/lib/passwordStrength";
import styles from "./AccountRules.module.css";

type Rule = { id: string; label: string; ok: boolean; symbols?: string };

export const usernameRegex = /^[a-zA-Z0-9_]+$/;

export function usernameRules(value: string, current: string, available: boolean): Rule[] {
  const typed = value.trim();
  return [
    { id: "chars", label: "فقط حروف انگلیسی، عدد و خط زیر (_)", ok: usernameRegex.test(typed) },
    { id: "new", label: "با نام کاربری فعلی فرق دارد", ok: !!typed && typed !== current },
    { id: "free", label: "کس دیگری آن را ندارد", ok: available },
  ];
}

function RuleList({ rules, columns = false }: { rules: Rule[]; columns?: boolean }) {
  return (
    <ul className={styles.rules} data-columns={columns || undefined}>
      {rules.map((rule) => (
        <li key={rule.id} data-ok={rule.ok || undefined}>
          <i aria-hidden="true">
            <Check size={11} strokeWidth={3} />
          </i>
          <span>
            {rule.label}
            {rule.symbols && <> <bdi dir="ltr">{rule.symbols}</bdi></>}
          </span>
          <span className="sr-only">{rule.ok ? "برقرار است" : "برقرار نیست"}</span>
        </li>
      ))}
    </ul>
  );
}

export function RuleBox({ kind, rules, heading: Heading = "h4" }: { kind: "username" | "password"; rules: Rule[]; heading?: "h3" | "h4" }) {
  const password = kind === "password";
  const Icon = password ? ShieldCheck : AtSign;
  return (
    <div className={styles.box}>
      <Heading className={styles.title}>
        <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
        {password ? "شرایط رمز عبور تازه" : "شرایط نام کاربری تازه"}
      </Heading>
      <RuleList rules={rules} columns={password} />
    </div>
  );
}

type PasswordGuideProps = {
  strength: ReturnType<typeof evaluatePassword>;
  heading?: "h3" | "h4";
};

export function PasswordGuide({ strength, heading = "h3" }: PasswordGuideProps) {
  const { level, label, rules, extras } = strength;
  return (
    <div className={styles.guide} dir="rtl">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-gray-700">قدرت رمز عبور</span>
        <span key={level} className={`${styles.level} admin-swap`} data-l={level}>
          {level ? label : "هنوز چیزی ننوشته‌اید"}
        </span>
      </div>
      <div className={styles.meter} data-l={level} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <span className="sr-only" aria-live="polite">
        قدرت رمز عبور: {level ? label : "خالی"}
      </span>
      <RuleBox heading={heading} kind="password" rules={rules} />
      <p className="mt-4 flex items-center gap-1.5 border-t border-dashed border-gray-200 pt-3 text-[11px] font-semibold text-gray-400">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        برای رمز قوی‌تر
      </p>
      <RuleList rules={extras} columns />
    </div>
  );
}
