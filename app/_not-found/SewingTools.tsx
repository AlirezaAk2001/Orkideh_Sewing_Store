import SewingKit from "../components/SewingKit";

export default function SewingTools() {
  return (
    <div className="n4-decor" aria-hidden="true">
      <div className="n4-light" />
      <div className="n4-dots" />
      <svg className="n4-trails" viewBox="0 0 1440 820" preserveAspectRatio="none" fill="none" strokeLinecap="round">
        <path d="M-18 126C164 6 245 374 399 173S762 280 835 90S1210 203 1474 74" />
        <path d="M-17 527C102 373 358 681 223 717C78 756 362 396 620 706S889 380 1200 587S1490 654 1503 782" />
        <path d="M1454 300C1304 382 1158 233 1234 227S1180 469 1001 411S620 333 468 421S173 293 -24 418" />
      </svg>
      <SewingKit className="n4-prop" />
      <div className="n4-stars">
        {[[11,24],[28,59],[35,14],[7,81],[63,12],[72,42],[89,76],[94,32],[32,86],[65,91],[18,46],[86,18]].map(([x,y], i) => (
          <i key={i} style={{ left: x + "%", top: y + "%", animationDelay: -i*.7 + "s" }} />
        ))}
      </div>
    </div>
  );
}
