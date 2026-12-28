import "./sewing-kit.css";

// نقش‌ها و گرادیان‌های مشترک ابزارها، مستقل از آیکون‌های رابط کاربری فروشگاه
function Materials() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="sew-paints">
      <defs>
        <linearGradient id="sew-pink">
          <stop stopColor="#b91569" /><stop offset=".18" stopColor="#fc6f9e" /><stop offset=".36" stopColor="#ff9abb" />
          <stop offset=".62" stopColor="#f45096" /><stop offset="1" stopColor="#b9186b" />
        </linearGradient>
        <linearGradient id="sew-gold" x1="0" y1="0" x2=".52" y2="1">
          <stop stopColor="#e9a136" /><stop offset=".32" stopColor="#fff5c8" /><stop offset=".56" stopColor="#ffca63" />
          <stop offset=".76" stopColor="#db8334" /><stop offset="1" stopColor="#ffda8b" />
        </linearGradient>
        <linearGradient id="sew-pearl" x1="0" y1="0" x2=".4" y2="1">
          <stop stopColor="#fffefb" /><stop offset=".52" stopColor="#ffebce" /><stop offset="1" stopColor="#df9e77" />
        </linearGradient>
        <linearGradient id="sew-blade" x1=".2" y1="0" x2=".6" y2="1">
          <stop stopColor="#6d6885" /><stop offset=".2" stopColor="#c0bbd0" /><stop offset=".53" stopColor="#fcf9ff" />
          <stop offset=".64" stopColor="#dad5e8" /><stop offset="1" stopColor="#8f879f" />
        </linearGradient>
        <radialGradient id="sew-berry" cx=".28" cy=".2" r=".79">
          <stop stopColor="#fff4fa" /><stop offset=".28" stopColor="#ff93bf" /><stop offset=".76" stopColor="#f24589" /><stop offset="1" stopColor="#be125d" />
        </radialGradient>
        <radialGradient id="sew-violet" cx=".32" cy=".17" r=".86">
          <stop stopColor="#f4d8ff" /><stop offset=".35" stopColor="#deb6ff" /><stop offset="1" stopColor="#a077e6" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function Spool() {
  return (
    <svg viewBox="0 0 120 130">
      <path className="sew-unwind" d="M75 91C141 88 122 39 105 59S204 141 189 83" stroke="#dd4383" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="60" cy="112" rx="45" ry="12" fill="#be7356" />
      <rect x="15" y="98" width="90" height="21" rx="9" fill="url(#sew-pearl)" />
      <ellipse cx="60" cy="99" rx="45" ry="12" fill="#f3bc94" />
      <g className="sew-bobbin">
        <path d="M23 23H97V96C97 112 23 112 23 96Z" fill="url(#sew-pink)" />
        {Array.from({ length: 19 }, (_, i) => <path key={i} d={`M23 ${23 + i * 4} q37 17 74 0`} fill="none" stroke={i % 3 ? "#ffdeeb77" : "#c5296888"} strokeWidth="1.7" />)}
        <path d="M23 62L97 48M23 85Q71 77 97 86M23 29Q69 47 97 44" fill="none" stroke="#fff4" strokeWidth="1.8" />
      </g>
      <path d="M15 14H105V24C104 41 16 41 15 24Z" fill="url(#sew-pearl)" stroke="#d19a76" />
      <ellipse cx="60" cy="15" rx="45" ry="12" fill="#ffe1bd" stroke="#fff4d9" strokeWidth="2" />
      <ellipse cx="60" cy="14" rx="16" ry="5" fill="#a5534a" stroke="#e8aa84" strokeWidth="3" />
    </svg>
  );
}

function Scissors() {
  return (
    <svg viewBox="0 0 168 124">
      {[false,true].map(flip => (
        <g key={String(flip)} transform={flip ? "translate(0 124) scale(1 -1)" : undefined}>
          <g className="sew-blades">
            <path d="M48 91L69 63Q81 47 161 21Q147 48 82 68L54 99Z" fill="url(#sew-blade)" stroke="#84718d" strokeWidth="1.6" />
            <path d="M75 64L157 24Q114 45 76 56" fill="#fff9" />
            <path d="M63 75L50 84" stroke="#bd245e" strokeWidth="11" strokeLinecap="round" />
            <ellipse cx="32" cy="93" rx="24" ry="18" transform="rotate(-28 32 93)" fill="none" stroke="#a81e5d" strokeWidth="14" />
            <ellipse cx="32" cy="91" rx="24" ry="18" transform="rotate(-28 32 91)" fill="none" stroke="url(#sew-pink)" strokeWidth="11" />
            <path d="M11 92Q16 76 38 74" fill="none" stroke="#ffdef1" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        </g>
      ))}
      <circle cx="76" cy="62" r="8" fill="url(#sew-gold)" stroke="#855858" strokeWidth="1.5" />
      <path d="M72 65L80 59" stroke="#8c5c44" strokeWidth="2.5" />
    </svg>
  );
}

function Button() {
  return (
    <svg viewBox="0 0 108 108" className="sew-tilt">
      <circle cx="54" cy="57" r="49" fill="#8052b5" />
      <circle cx="54" cy="51" r="48.5" fill="url(#sew-violet)" stroke="#bc90e0" strokeWidth="2" />
      <circle cx="54" cy="51" r="44" stroke="#fffc" fill="none" />
      <circle cx="54" cy="51" r="36" fill="#8d54cb" />
      <circle cx="54" cy="53" r="34" fill="url(#sew-violet)" />
      <path className="sew-reflection" d="M18 29A42 42 0 0 1 57 9" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" />
      {[38,64].flatMap(y => [41,67].map(x => (
        <g key={x + ":" + y}>
          <circle cx={x} cy={y} r="7" stroke="#f8e9ff" strokeWidth="2" fill="#7447a8" />
          <circle cx={x} cy={y + 1.5} r="5.3" fill="#fff2fb" />
        </g>
      )))}
    </svg>
  );
}

function Tape() {
  return (
    <svg viewBox="0 0 180 140">
      <path d="M15 48H126V88C126 128 15 128 15 88Z" fill="url(#sew-gold)" stroke="#de962f" />
      <ellipse cx="70.5" cy="48" rx="55.5" ry="31.5" fill="#ffda78" stroke="#d89336" strokeWidth="1.6" />
      {[48,41,34,27].map(r => <ellipse key={r} cx="70" cy="48" rx={r} ry={r*.52} fill="none" stroke="#e5a749" strokeWidth="2" />)}
      <ellipse cx="70" cy="48" rx="20" ry="10" fill="#bc7332" />
      <path d="M52 51Q70 41 88 51Q70 63 52 51" fill="#ffefdb" />
      <g className="sew-tape-end">
        <path d="M15 48C15 114 131 55 171 78L170 119C129 97 15 156 15 88Z" fill="url(#sew-gold)" stroke="#de962f" strokeWidth="1.4" />
        <path d="M16 57C25 112 131 60 167 81" fill="none" stroke="#fff8d8" strokeWidth="2.4" />
        {[74,78,81,83,84,85,85,85,84,83,82,81,80,79,79,78,78,79].map((y, i) => (
          <path key={i} stroke="#80402c" strokeWidth="2" d={`M${26 + i*7.5} ${y}v${i%4 ? 10 : 19}`} />
        ))}
        <path d="M158 75L173 78L172 120L157 116Z" fill="url(#sew-blade)" stroke="#8a7483" />
      </g>
    </svg>
  );
}

function SafetyPin() {
  return (
    <svg viewBox="0 0 70 132" className="sew-pin-sway">
      <path id="sew-pin-body" d="M18 30L23 101A13 13 0 1 0 36 88C22 88 24 108 35 108S53 94 53 73" fill="none" />
      <use href="#sew-pin-body" stroke="#bd7331" strokeWidth="7" />
      <use href="#sew-pin-body" stroke="url(#sew-gold)" strokeWidth="5" />
      <path d="M17 29L22 100" stroke="#fff4cc" strokeWidth="1.5" />
      <g className="sew-pin-arm">
        <path d="M53 74L48 26" stroke="#bd7331" strokeWidth="7" />
        <path d="M53 74L48 26" stroke="url(#sew-gold)" strokeWidth="5" />
        <path d="M50 46L52 74" stroke="#fff4cc" strokeWidth="1.5" />
      </g>
      <path d="M13 25Q13 4 35 6Q56 6 55 26L52 39H36L32 27L14 33Z" fill="url(#sew-gold)" stroke="#d0893b" strokeWidth="2" />
      <path d="M20 18Q25 9 39 11" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Pins() {
  return (
    <svg viewBox="0 0 100 130">
      <path d="M21 21L76 125L17 23ZM83 37L24 114L80 33Z" stroke="#787086" fill="url(#sew-blade)" />
      <path d="M19 22L60 98M81 36L40 92" stroke="#fff" />
      <circle cx="18" cy="20" r="14" fill="url(#sew-berry)" />
      <circle cx="82" cy="33" r="12" fill="url(#sew-violet)" />
      <circle className="sew-glint" cx="78" cy="28" r="3" fill="white" />
    </svg>
  );
}

const tools = [Spool, SafetyPin, Scissors, Button, Pins, Tape];

export default function SewingKit({ className }: { className: string }) {
  return (
    <>
      <Materials />
      {tools.map((Tool, i) => (
        <div className={`${className} ${className}-${i}`} key={i}>
          <div className="sew-float"><Tool /></div>
        </div>
      ))}
    </>
  );
}
