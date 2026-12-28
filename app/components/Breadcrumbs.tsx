import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, House, LayoutGrid } from "lucide-react";
import styles from "./Breadcrumbs.module.css";

type Crumb = { label: string; href: string; icon: ReactNode };
type Props = { parents?: Crumb[]; current: string; className?: string };

const home: Crumb = { label: "خانه", href: "/", icon: <House /> };
export const productsCrumb: Crumb = { label: "محصولات", href: "/products", icon: <LayoutGrid /> };

export default function Breadcrumbs({ parents = [], current, className }: Props) {
  const links = [home, ...parents];
  return (
    <nav aria-label="مسیر صفحه" dir="rtl" className={className}>
      <ol className={styles.trail}>
        {links.map(({ label, href, icon }, index) => (
          <li key={href} className={styles.step} style={{ "--step": index }}>
            <Link href={href} className={styles.link} aria-label={label}>
              <span className={styles.icon} aria-hidden="true">{icon}</span>
              <bdi>{label}</bdi>
            </Link>
            <ChevronLeft className={styles.arrow} aria-hidden="true" />
          </li>
        ))}
        <li className={styles.current} aria-current="page" style={{ "--step": links.length }}>
          <svg className={styles.button} viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 4a8.5 8.5 0 0 1 7-2.5" fill="none" stroke="#fff" strokeLinecap="round" />
            <circle cx="7.25" cy="7.25" r="1.7" /><circle cx="12.75" cy="7.25" r="1.7" />
            <circle cx="7.25" cy="12.75" r="1.7" /><circle cx="12.75" cy="12.75" r="1.7" />
          </svg>
          <bdi>{current}</bdi>
        </li>
      </ol>
    </nav>
  );
}
