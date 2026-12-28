import { useId } from "react";
import { logoArt } from "@/lib/logoArt";

const gears = [
  { x: 94, y: 232, scale: 1.03, speed: 17, color: "lilac", reverse: true },
  { x: 183, y: 490, scale: .78, speed: 13, color: "rose", reverse: false },
  { x: 441, y: 94, scale: .92, speed: 15, color: "rose", reverse: false },
  { x: 497, y: 135, scale: .71, speed: 15, color: "lilac", reverse: true },
  { x: 532, y: 407, scale: 1.05, speed: 19, color: "lilac", reverse: false },
];
const sparks = [[175, 102, 10], [96, 402, 8], [364, 550, 12], [563, 327, 9], [313, 63, 6]];
const teeth = "M-7-43Q-7-46-4-46H4Q7-46 7-43L9-35Q14-34 18-31L25-35Q28-37 30-35L35-30Q37-28 35-25L31-18Q34-14 35-9L43-7Q46-7 46-4V4Q46 7 43 7L35 9Q34 14 31 18L35 25Q37 28 35 30L30 35Q28 37 25 35L18 31Q14 34 9 35L7 43Q7 46 4 46H-4Q-7 46-7 43L-9 35Q-14 34-18 31L-25 35Q-28 37-30 35L-35 30Q-37 28-35 25L-31 18Q-34 14-35 9L-43 7Q-46 7-46 4V-4Q-46-7-43-7L-35-9Q-34-14-31-18L-35-25Q-37-28-35-30L-30-35Q-28-37-25-35L-18-31Q-14-34-9-35Z M0-15a15 15 0 1 0 0 30a15 15 0 1 0 0-30";
const spanner = "M-19 0a19 19 0 0 1 35-10Q20-6 28-7L112-11Q119-11 124-19A31 31 0 0 1 169-24Q171-22 168-21L145-17L139-1L153 13L176 9Q179 9 178 12A32 32 0 0 1 125 20Q120 12 111 11L28 7Q20 6 16 10A19 19 0 0 1-19 0Z";

export default function RepairScene() {
  const id = "repair" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const paint = (key: string) => "url(#" + id + key + ")";
  return (
    <svg viewBox="0 0 640 600" className="mt-scene" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id + "rose"} x2=".7" y2="1">
          <stop stopColor="#ffdeed"/><stop offset=".46" stopColor="#ff99c8"/><stop offset="1" stopColor="#e94393"/>
        </linearGradient>
        <linearGradient id={id + "lilac"} x2=".5" y2="1">
          <stop stopColor="#f4e9ff"/><stop offset=".45" stopColor="#d2aaff"/><stop offset="1" stopColor="#9863df"/>
        </linearGradient>
        <linearGradient id={id + "steel"} x1="0" x2="0" y2="1">
          <stop stopColor="#fff"/><stop offset=".26" stopColor="#f1f4ff"/><stop offset=".5" stopColor="#b5bdd4"/>
          <stop offset=".77" stopColor="#e3e7f2"/><stop offset="1" stopColor="#8791b2"/>
        </linearGradient>
        <linearGradient id={id + "brass"} x2=".75" y2="1">
          <stop stopColor="#fff3ba"/><stop offset=".5" stopColor="#ffcb56"/><stop offset="1" stopColor="#ed841c"/>
        </linearGradient>
        <linearGradient id={id + "green"} x2=".7" y2="1">
          <stop stopColor="#53e4ba"/><stop offset="1" stopColor="#008360"/>
        </linearGradient>
        <radialGradient id={id + "halo"}>
          <stop offset="0" stopColor="#f790bf" stopOpacity=".73"/>
          <stop offset=".64" stopColor="#f9a2c9" stopOpacity=".38"/>
          <stop offset="1" stopColor="#dcc4ff" stopOpacity="0"/>
        </radialGradient>
        <path id={id + "cog"} d={teeth} fillRule="evenodd"/>
        <path id={id + "tool"} d={spanner}/>
      </defs>

      <circle cx="320" cy="300" r="290" fill={paint("halo")} className="mt-halo" />
      <g transform="translate(320 300)">
        <g fill="none" strokeWidth="1.5">
          <circle r="270" stroke="#d8b8ee" strokeDasharray="2 8" strokeLinecap="round"/>
          <circle r="233" stroke="#edaacb" strokeOpacity=".6"/>
          <circle r="200" stroke="#e9a1ca" strokeDasharray="8 8" strokeLinecap="round"/>
          <path d="M-199 0A199 199 0 0 1-100-172M100 172A199 199 0 0 0 199 0" stroke="#fff" strokeWidth="3" />
        </g>
        <g className="mt-orbit">
          <circle cx="-138" cy="-188" r="6" fill="#fd70ac"/>
          <circle cx="110" cy="205" r="5" fill="#ad68ec"/>
          <circle cx="267" cy="-40" r="5" fill="#fd9fca"/>
          <circle cx="-221" cy="155" r="4" fill="#c69cea"/>
        </g>
      </g>
      {gears.map(({ x, y, scale, speed, color, reverse }) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${scale})`} className="mt-gear">
          <g className="mt-brake" style={{ "--stop": reverse ? "-17deg" : "17deg" }}>
            <g className="mt-turn" style={{ animationDuration: speed + "s", animationDirection: reverse ? "reverse" : "normal" }}>
              <use href={"#" + id + "cog"} y="3" fill={color === "rose" ? "#ce5187" : "#8051bd"}/>
              <use href={"#" + id + "cog"} fill={paint(color)} stroke="white" strokeOpacity=".72" strokeWidth="1.5"/>
              <circle r="23" stroke="white" strokeWidth="2" fill="none" opacity=".55"/>
            </g>
          </g>
        </g>
      ))}
      {sparks.map(([x, y, s], i) => <g key={x} transform={`translate(${x} ${y}) scale(${s / 10})`}>
        <path className="mt-star" style={{ animationDelay: -i * .8 + "s" }} d="M0-12Q1-1 11 0Q1 1 0 12Q-1 1-11 0Q-1-1 0-12" fill={i % 2 ? "#ac77e5" : "#f960a8"}/>
      </g>)}

      {/* نقاشی اصلی ثابت می‌ماند. پیچ، نخ گره‌خورده و آچار فقط در این صحنه روی آن قرار می‌گیرند. */}
      <g className="mt-machine">
        <circle cx="320" cy="300" r="174" fill="white" className="mt-medallion" />
        <circle cx="320" cy="300" r="167" stroke="#ed8bbb" strokeDasharray="5 5" strokeWidth="2" fill="none"/>
        <g transform="translate(160 140) scale(1.25)" dangerouslySetInnerHTML={{ __html: logoArt(id + "machine") }}/>
        <path d="M235 337c4 13-21 7-10 15s19-10 5-6-4 18 10 13q10-4 10 6" fill="none" stroke="#ffb5d7" strokeWidth="2" strokeLinecap="round"/>
        <g transform="translate(201 187)" className="mt-warning">
          <circle r="34" fill="#fff" />
          <path d="M-5-17Q0-25 5-17L22 11Q26 19 16 19H-16Q-26 19-22 11Z" fill={paint("brass")} stroke="#e98a1e" strokeWidth="1.5"/>
          <path d="M0-7V4M0 11v.3" stroke="#843e12" strokeLinecap="round" strokeWidth="4.5"/>
        </g>
        <g transform="translate(375 325)">
          <circle r="25" fill="#59536e" stroke={paint("steel")} strokeWidth="4"/>
          <circle r="22" stroke="#a49fb6" strokeWidth="4" strokeDasharray="4 5" fill="none"/>
          <g className="mt-wrench">
            <use href={"#" + id + "tool"} y="3" fill="#524771" stroke="#524771" strokeWidth="3" />
            <use href={"#" + id + "tool"} fill={paint("steel")} stroke="#776c92" strokeWidth="1.5"/>
            <path d="M26-5L114-9Q122-9 128-18Q141-34 162-25" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
            <path d="M38-3L108-6Q116-6 116 0T108 6L38 3Q33 0 38-3" fill="#71638f"/>
            <path d="M39 0H107" fill="none" stroke="#bfa9eb" strokeWidth="2.5" strokeLinecap="round"/>
            <circle r="13" fill="#474361" stroke="#fff" strokeWidth="1.5"/>
            <path d="M-6-10H6L12 0L6 10H-6L-12 0Z" fill={paint("brass")}/>
            <path d="M-5 0H5" stroke="#9c5e22" strokeWidth="3" strokeLinecap="round"/>
          </g>
          <path className="mt-torque" d="M-24 23l-9 9M-10 30l-3 13M4 31l4 10" stroke="#ffbc42" strokeWidth="4" strokeLinecap="round"/>
        </g>
      </g>

      <g transform="translate(320 300)">
        <g className="mt-seal">
          <circle r="151" fill="#fff" className="mt-medallion"/>
          <circle r="134" fill={paint("green")}/>
          <circle r="122" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="6 6" opacity=".6"/>
          <path d="M-63 2L-18 47L66-45" pathLength="1" stroke="#fff" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
        </g>
        {Array.from({ length: 14 }, (_, i) => <g key={i} transform={"rotate(" + i * 360 / 14 + ")"}>
          <rect className="mt-confetti" style={{ animationDelay: (i % 3) * .06 + "s" }} width="8" height={i % 2 ? 19 : 9} rx="4" x="-4" y="-141"
            fill={["#f94a98", "#8955e4", "#15b995", "#ffc24b"][i % 4]}/>
        </g>)}
      </g>
    </svg>
  );
}
