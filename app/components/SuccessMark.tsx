import "./success-mark.css";

const CONFETTI = ["var(--color-brand-500)", "#10b981", "#f59e0b"];

export default function SuccessMark() {
  return (
    <span className="success-mark" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} style={{ "--a": `${i * 30}deg`, background: CONFETTI[i % CONFETTI.length] }} />
      ))}
      <svg viewBox="0 0 52 52" fill="none">
        <circle className="success-mark-disc" cx="26" cy="26" r="24" />
        <path className="success-mark-tick" d="M15.5 27l7 7L37 19.5" pathLength="1" />
      </svg>
    </span>
  );
}
