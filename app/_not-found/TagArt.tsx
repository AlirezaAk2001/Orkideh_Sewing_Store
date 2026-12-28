import OrkiMark from "../components/assistant/OrkiMark";

// حلقه، نوک سوزن و نخ یک محور مشترک دارند. مسیر رفت و برگشت نخ از چشم سوزن می‌گذرد.
export function HangingThread() {
  return (
    <div aria-hidden="true" className="n4-suspension">
      <svg className="n4-cord" viewBox="0 0 90 340" preserveAspectRatio="none" fill="none">
        <path id="n4-yarn" d="M66 -8C8 163 66 250 45 340" pathLength="1" />
        <use href="#n4-yarn" stroke="#b31969" strokeWidth="2.8" className="n4-draw" />
        <use href="#n4-yarn" stroke="#fb87b8" strokeWidth="1.5" strokeDasharray=".01 .007" className="n4-ply" />
      </svg>
      <svg className="n4-eyelet" viewBox="0 0 40 40">
        <defs>
          <linearGradient id="n4-chrome" x1="0" y1="0" x2="1" y2=".83">
            <stop stopColor="#71566a" /><stop offset=".23" stopColor="#fff7f1" />
            <stop offset=".4" stopColor="#e9b799" /><stop offset=".59" stopColor="#a66162" />
            <stop offset=".78" stopColor="#fff2d6" /><stop offset="1" stopColor="#af776b" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="21" r="18" fill="#6a254529" />
        <circle cx="20" cy="20" r="17" fill="url(#n4-chrome)" stroke="#a8695e" />
        <circle cx="20" cy="20" r="15" fill="none" stroke="#fff" opacity=".65" />
        <circle cx="20" cy="20" r="11" fill="url(#n4-chrome)" transform="rotate(180 20 20)" />
        <circle cx="20" cy="20" r="9" fill="#65344f" />
        <ellipse cx="20" cy="22.5" rx="8" ry="6" fill="#f3d9e3" />
      </svg>
      <svg className="n4-needle" viewBox="-52 0 104 120" fill="none">
        <defs>
          <linearGradient id="n4-steel">
            <stop stopColor="#59546c" /><stop offset=".28" stopColor="#b0afc4" />
            <stop offset=".46" stopColor="white" /><stop offset=".66" stopColor="#d0ccdb" />
            <stop offset="1" stopColor="#5c536c" />
          </linearGradient>
          <path id="n4-steel-pin" fillRule="evenodd" d="M0 -9C-8 -9 -6 6 -4 15Q-2.8 23 -2.6 43L-.6 116Q0 122 .6 116L2.6 43Q2.8 23 4 15C6 6 8 -9 0 -9ZM0 -5C3.9 -5 2 11 0 11S-3.9 -5 0 -5Z" />
          <clipPath id="n4-steel-cut"><use href="#n4-steel-pin" /></clipPath>
        </defs>
        <g className="n4-fall">
          <use href="#n4-steel-pin" fill="url(#n4-steel)" stroke="#645970" strokeWidth=".8" />
          <g clipPath="url(#n4-steel-cut)">
            <path className="n4-glint" stroke="white" strokeWidth="12" d="M-9 -10L9 -21" />
          </g>
          <path className="n4-loop n4-draw" pathLength="1" d="M0 0C0 4 26 -18 19 2S-14 -1 -12 27S19 99 0 121"
            stroke="#dc307d" strokeWidth="2.5" strokeLinecap="round" />
          <path className="n4-loop n4-draw" pathLength="1" d="M0 0C0 4 26 -18 19 2S-14 -1 -12 27S19 99 0 121"
            stroke="#ff9ec3" strokeWidth=".85" transform="translate(-.6 0)" />
        </g>
      </svg>
    </div>
  );
}

// چهار فارسی با یک درز داخلی مستقل؛ همین قالب برای هر دو طرف دکمه به کار می‌رود.
function Four({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 12)`}>
      <use href="#n4-four" fill="#92236e" transform="translate(0 4)" />
      <use href="#n4-four" fill="url(#n4-floss)" stroke="#b42b7f" strokeWidth="1.6" />
      <use href="#n4-four" fill="url(#n4-weave)" />
      <use href="#n4-four" fill="none" stroke="#ffffff70" strokeWidth="1.15" transform="translate(0 1.6)" />
      <g mask="url(#n4-sewing)">
        <use href="#n4-seam" fill="none" stroke="#a8166b" transform="translate(.5 1)" />
        <use href="#n4-seam" fill="none" stroke="#fff3f6" />
      </g>
    </g>
  );
}

function Orki() {
  return (
    <span className="n4-orki" aria-hidden="true">
      <OrkiMark mood="lost" size={100} />
      <svg className="n4-hands" viewBox="0 0 100 100" fill="none" strokeLinecap="round">
        <g stroke="#b02e7b" strokeWidth="2.3">
          <path d="M4 82C12 62 25 72 33 73L42 79M55 84L66 77C90 67 95 92 109 81" />
          <path d="M40 78L46 76M39 77L42 84M55 84L52 79M55 84L51 88" strokeWidth="1.3" />
        </g>
        <g fill="#fff9fc" stroke="#f59dc6" strokeWidth="1.6">
          <path d="M22 65C25 60 32 62 32 68C32 81 18 80 14 74C10 68 16 62 22 65Z" />
          <path d="M70 68C76 63 86 71 80 78C77 85 60 83 61 74C61 69 66 65 70 68Z" />
        </g>
        <path d="M73 21Q78 16 79 11M80 26L90 21M84 32L90 33" stroke="#dd6fa6" strokeWidth="2.5" />
      </svg>
    </span>
  );
}

export function StitchedCode() {
  return (
    <h1 className="n4-code">
      <span className="sr-only">۴۰۴</span>
      <Orki />
      <svg className="n4-numbers" viewBox="0 0 386 168" aria-hidden="true">
        <defs>
          <linearGradient id="n4-floss" x1="0" y1="0" x2=".95" y2=".92">
            <stop stopColor="#ff75ab" /><stop offset=".45" stopColor="#df277d" />
            <stop offset=".8" stopColor="#b82b99" /><stop offset="1" stopColor="#9443c9" />
          </linearGradient>
          <linearGradient id="n4-button-glaze" x1="0" y1="0" x2=".5" y2="1">
            <stop stopColor="#ebb6ff" /><stop offset=".38" stopColor="#d782ef" />
            <stop offset="1" stopColor="#954cd3" />
          </linearGradient>
          <pattern id="n4-weave" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
            <path stroke="#fff" strokeOpacity=".19" strokeWidth="1.4" d="M0 1H5" />
            <path stroke="#62115e" strokeOpacity=".13" d="M0 3H5" />
          </pattern>
          <path id="n4-four" d="M6 9L25 2Q29 1 30 5L42 39C45 5 75 -9 105 10Q110 13 107 18L100 33Q99 37 94 35C75 26 66 34 65 49C74 54 93 53 103 48Q108 46 109 52L112 70Q113 75 109 76C90 84 65 83 48 76Q50 96 50 131Q50 136 45 136H22Q17 136 17 130C17 73 15 47 3 16Q1 11 6 9Z" />
          <path id="n4-seam" d="M9 15L25 9L45 60C49 25 61 -3 101 16L95 28C71 17 58 34 59 53C65 59 85 63 103 55L106 70C91 77 63 77 41 65Q44 98 44 130H23Q24 52 9 15Z"
            strokeWidth="2.7" strokeLinecap="round" strokeDasharray="5 6" />
          <mask id="n4-sewing" maskUnits="userSpaceOnUse" x="-4" y="-4" width="124" height="150">
            <path className="n4-sew n4-draw" pathLength="1" d="M9 15L25 9L45 60C49 25 61 -3 101 16L95 28C71 17 58 34 59 53C65 59 85 63 103 55L106 70C91 77 63 77 41 65Q44 98 44 130H23Q24 52 9 15Z" fill="none" stroke="white" strokeWidth="10" />
          </mask>
          <clipPath id="n4-polish">
            <use href="#n4-four" transform="translate(6 12)" />
            <use href="#n4-four" transform="translate(266 12)" />
            <circle cx="193" cy="83" r="58" />
          </clipPath>
          <linearGradient id="n4-shine" x1="0" y1="0" x2="1" y2=".15">
            <stop stopColor="white" stopOpacity="0" /><stop offset=".5" stopColor="white" stopOpacity=".64" /><stop offset="1" stopColor="white" stopOpacity="0" />
          </linearGradient>
        </defs>
        <Four x={6} />
        <g transform="translate(193 83)">
          <circle r="58" cy="5" fill="#7033a4" />
          <circle r="58" fill="url(#n4-button-glaze)" stroke="#aa62d4" strokeWidth="2" />
          <circle r="54" fill="none" stroke="#ffffff80" strokeWidth="2" />
          <circle r="44" fill="url(#n4-button-glaze)" transform="rotate(180)" stroke="#8a38b1" strokeWidth="2" />
          <circle r="40" fill="#b157d5" />
          <path d="M-46 -21A51 51 0 0 1 17 -48" stroke="#fff9" strokeLinecap="round" strokeWidth="5" fill="none" />
          {[-16, 16].flatMap(x => [-16, 16].map(y => (
            <circle key={x + ":" + y} cx={x} cy={y} r="9" fill="#542873" stroke="#e8a7f5" strokeWidth="2" />
          )))}
          <path className="n4-cross n4-draw" pathLength="1" stroke="#702780" strokeWidth="9" strokeLinecap="round" d="M-16 -14L16 18M16 -14L-16 18" />
          <path className="n4-cross n4-draw" pathLength="1" stroke="#ffedcc" strokeWidth="8" strokeLinecap="round" d="M-16 -16L16 16M16 -16L-16 16" />
          <path className="n4-cross n4-draw" pathLength="1" stroke="white" strokeWidth="3" strokeLinecap="round" d="M16 -18L-16 14" />
        </g>
        <Four x={266} />
        <g clipPath="url(#n4-polish)">
          <rect className="n4-polish" x="-153" width="147" height="170" fill="url(#n4-shine)" />
        </g>
      </svg>
    </h1>
  );
}
