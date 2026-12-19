"use client";

import Link from "next/link";

// متن پاسخ اُرکی با قالب‌بندی ساده و امن (همان که دستور سیستم اجازه می‌دهد): بند، فهرست با «- » یا «۱.»، **پررنگ** و لینک داخلی سایت [متن](/مسیر).
// هیچ HTML خامی ساخته نمی‌شود؛ لینکی که با / شروع نشود (بیرونی یا javascript:) فقط متن می‌ماند. onNavigate: کلیک روی لینک (بستن پنل در گوشی)

const INLINE = /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\((\/[^)\s]*)\)/g;
const BULLET = /^\s*(?:[-•*]|[0-9۰-۹]+[.)])\s+/;

function inline(text, onNavigate, keyBase) {
  const out = [];
  let last = 0;
  let n = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const key = `${keyBase}-${n++}`;
    if (match[1]) out.push(<strong key={key}>{match[1]}</strong>);
    else if (!match[3].startsWith("//"))
      out.push(
        <Link key={key} href={match[3]} className="oa-link" onClick={onNavigate}>
          {match[2]}
        </Link>
      );
    else out.push(match[2]);
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function RichText({ text, onNavigate, caret = false }: { text: string; onNavigate?: () => void; caret?: boolean }) {
  const lines = String(text ?? "").split("\n");
  const blocks = [];
  for (const line of lines) {
    if (!line.trim()) {
      blocks.push({ type: "gap" });
    } else if (BULLET.test(line)) {
      const prev = blocks[blocks.length - 1];
      const item = line.replace(BULLET, "");
      if (prev?.type === "list") prev.items.push(item);
      else blocks.push({ type: "list", ordered: /^\s*[0-9۰-۹]/.test(line), items: [item] });
    } else {
      const prev = blocks[blocks.length - 1];
      if (prev?.type === "p") prev.lines.push(line);
      else blocks.push({ type: "p", lines: [line] });
    }
  }
  const content = blocks.filter((b) => b.type !== "gap");
  return (
    <div className="oa-rich">
      {content.map((b, i) => {
        const tail = caret && i === content.length - 1 ? <span className="oa-caret" aria-hidden="true" /> : null;
        if (b.type === "list") {
          const List = b.ordered ? "ol" : "ul";
          return (
            <List key={i}>
              {b.items.map((item, j) => (
                <li key={j}>
                  {inline(item, onNavigate, `${i}-${j}`)}
                  {j === b.items.length - 1 && tail}
                </li>
              ))}
            </List>
          );
        }
        return (
          <p key={i}>
            {b.lines.map((l, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {inline(l, onNavigate, `${i}-${j}`)}
              </span>
            ))}
            {tail}
          </p>
        );
      })}
      {!content.length && caret && <span className="oa-caret" aria-hidden="true" />}
    </div>
  );
}
