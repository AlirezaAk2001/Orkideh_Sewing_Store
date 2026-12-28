import { Tag } from "lucide-react";
import SewingKit from "../components/SewingKit";
import SiteLogo from "../components/SiteLogo";
import TagMotion, { TagStat } from "./TagMotion";
import "./store-tag.css";

function Thread() {
  return (
    <svg className="ab-cord" viewBox="0 0 72 130" aria-hidden="true" fill="none" strokeLinecap="round">
      <defs>
        <linearGradient id="ab-rose-metal" x2=".8" y2="1">
          <stop stopColor="#873943" /><stop offset=".18" stopColor="#ffe7cc" />
          <stop offset=".38" stopColor="#fffae9" /><stop offset=".53" stopColor="#d88568" />
          <stop offset=".68" stopColor="#8e433b" /><stop offset=".88" stopColor="#ffd8b5" />
          <stop offset="1" stopColor="#af5c50" />
        </linearGradient>
        <path id="ab-yarn" d="M37 -2C25 26 44 45 34 71Q25 89 34 107Q38 112 40 104Q44 95 36 73" />
        <path id="ab-knot" d="M30 74q7 3 12 0m-13 4q6 4 13 0m-13 4q6 4 13 0" />
      </defs>
      <g className="ab-ring">
        <circle cx="36" cy="107.5" r="13.5" fill="#6c0b3b" opacity=".65" />
        <circle cx="36" cy="106" r="13" fill="url(#ab-rose-metal)" stroke="#b56658" />
        <circle cx="36" cy="106" r="11.5" stroke="#fff8" />
        <circle cx="36" cy="106" r="8.6" transform="rotate(180 36 106)" fill="url(#ab-rose-metal)" />
        <circle cx="36" cy="106" r="6.8" fill="#813453" />
        <ellipse cx="36" cy="108" rx="6" ry="4.4" fill="#fff1fa" />
      </g>
      <g className="ab-yarn">
        <use href="#ab-yarn" stroke="#983056" strokeWidth="4.8" />
        <use href="#ab-yarn" stroke="#ff8aac" strokeWidth="3.3" />
        <use href="#ab-yarn" stroke="#b92764" strokeWidth="3.7" strokeDasharray="1 3" />
        <use href="#ab-yarn" stroke="#ffe0bf" strokeWidth="1.5" transform="translate(-.6 -1)" strokeDasharray="2 2" />
        <path d="M35 74Q46 82 53 73T47 69Q35 72 49 84L58 89" stroke="#c3436f" strokeWidth="2.7" />
        <path d="M35 74Q46 82 53 73T47 69Q35 72 49 84L58 89" stroke="#ffe4c5" strokeWidth=".9" />
        <use href="#ab-knot" stroke="#8f1b50" strokeWidth="5" />
        <use href="#ab-knot" stroke="#f77994" strokeWidth="3.5" />
        <use href="#ab-knot" stroke="#ffe9c6" strokeWidth="1.4" transform="translate(0 -.7)" />
      </g>
    </svg>
  );
}

function Tools() {
  return (
    <div className="ab-tools" aria-hidden="true">
      <svg viewBox="0 0 540 510" preserveAspectRatio="none" className="ab-trails" fill="none">
        <path d="M-25 210C98 229 133 85 48 110S177 282 325 99S483 151 557 91" />
        <path d="M-12 423C57 503 166 410 345 400S543 222 485 274S587 350 537 475" />
      </svg>
      <SewingKit className="ab-tool" />
      {[[16, 42], [64, 5], [86, 62], [5, 68], [28, 12], [97, 39], [76, 97], [37, 93]].map(([x, y], i) => (
        <i className="ab-twinkle" key={x} style={{ left: x + "%", top: y + "%", animationDelay: -i * .66 + "s" }} />
      ))}
    </div>
  );
}

function StatIcon({ kind }: { kind: string }) {
  if (kind === "brand") return <Tag className="ab-brand-icon" aria-hidden="true" />;
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === "category" ? (
        <g className="ab-category-icon">
          <rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="14" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" />
        </g>
      ) : (
        <>
          <path d="M3 8v9l9 5 9-5V8M3 8l9 5 9-5M12 13v9" />
          <path className="ab-lid" d="M3 8l9-5 9 5M8 5l9 5" />
        </>
      )}
    </svg>
  );
}

export default function StoreTag({ stats }: { stats: { kind: string; label: string; count: number }[] }) {
  return (
    <TagMotion>
      <Tools />
      <div className="ab-swing">
        <Thread />
        <div className="ab-tag">
          <div className="ab-hem" aria-hidden="true" />
          <div className="ab-tag-logo" aria-hidden="true">
            <SiteLogo width={96} height={96} alt="" />
            <i className="ab-twinkle" /><i className="ab-twinkle" /><i className="ab-twinkle" />
          </div>
          <div className="ab-tag-copy">
            <p className="ab-tag-kicker">فروشگاه</p>
            <p className="ab-tag-name">چرخ خیاطی ارکیده</p>
            <p className="ab-tag-sub">فروش · تعمیرات · لوازم جانبی</p>
          </div>
          {stats.length > 0 && (
            <dl className="ab-tag-stats" style={{ "--n": stats.length }}>
              {stats.map(({ kind, count, label }, i) => (
                <TagStat key={kind} count={count} label={label} index={i}>
                  <StatIcon kind={kind} />
                </TagStat>
              ))}
            </dl>
          )}
        </div>
      </div>
    </TagMotion>
  );
}
