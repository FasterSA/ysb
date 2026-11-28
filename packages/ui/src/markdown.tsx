import type { ReactNode } from "react";

/**
 * Minimal, safe Markdown renderer for CMS content (no raw HTML, so no XSS).
 * Supports: ## / ### headings, paragraphs, - and 1. lists, > quotes, --- rules, **bold**, *italic*,
 * [links](url) and ![images](url). Links and image sources are restricted to safe schemes.
 */
const safeSrc = (u: string) => (/^(https:\/\/|\/)/i.test(u) && !/^\/\//.test(u) ? u : null);
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(!\[([^\]]*)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[3] !== undefined && m[0].startsWith("!")) {
      const src = safeSrc(m[3]);
      // eslint-disable-next-line @next/next/no-img-element
      if (src) out.push(<img key={`${keyBase}-${i++}`} src={src} alt={m[2]} loading="lazy" decoding="async" className="my-2 h-auto max-w-full rounded-[var(--radius-card)]" />);
    } else if (m[4]) out.push(<strong key={`${keyBase}-${i++}`}>{m[4]}</strong>);
    else if (m[5]) out.push(<em key={`${keyBase}-${i++}`}>{m[5]}</em>);
    else if (m[6]) {
      const href = m[7];
      const safe = /^(https?:\/\/|\/|#|mailto:)/i.test(href) ? href : "#";
      const ext = /^https?:\/\//i.test(safe);
      out.push(
        <a key={`${keyBase}-${i++}`} href={safe} {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {m[6]}
        </a>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source, className }: { source: string | null | undefined; className?: string }) {
  if (!source) return null;
  const blocks = source.replace(/\r\n/g, "\n").split(/\n{2,}/);
  const nodes: ReactNode[] = [];
  blocks.forEach((block, bi) => {
    const lines = block.split("\n").filter((l) => l.trim() !== "");
    if (!lines.length) return;
    if (lines.length === 1 && /^\s*(-{3,}|\*{3,})\s*$/.test(lines[0])) {
      nodes.push(<hr key={`hr${bi}`} />);
      return;
    }
    if (lines.every((l) => /^\s*>\s?/.test(l))) {
      nodes.push(<blockquote key={`q${bi}`}>{inline(lines.map((l) => l.replace(/^\s*>\s?/, "")).join(" "), `q${bi}`)}</blockquote>);
      return;
    }
    // A block may mix a heading line with list lines (e.g. "### Agenda\n- a\n- b").
    let buf: string[] = [];
    let listType: "ul" | "ol" | null = null;
    const flushList = (k: string) => {
      if (!buf.length || !listType) return;
      const items = buf.map((l, li) => <li key={li}>{inline(l.replace(/^(\s*[-*]|\s*\d+\.)\s+/, ""), `${k}-${li}`)}</li>);
      nodes.push(listType === "ul" ? <ul key={k}>{items}</ul> : <ol key={k}>{items}</ol>);
      buf = [];
      listType = null;
    };
    const para: string[] = [];
    const flushPara = (k: string) => {
      if (para.length) nodes.push(<p key={k}>{inline(para.join(" "), k)}</p>);
      para.length = 0;
    };
    lines.forEach((line, li) => {
      const k = `${bi}-${li}`;
      const h = /^(#{2,3})\s+(.*)$/.exec(line);
      const ul = /^\s*[-*]\s+/.test(line);
      const ol = /^\s*\d+\.\s+/.test(line);
      if (h) {
        flushPara(`p${k}`);
        flushList(`l${k}`);
        nodes.push(h[1] === "##" ? <h2 key={k}>{inline(h[2], k)}</h2> : <h3 key={k}>{inline(h[2], k)}</h3>);
      } else if (ul || ol) {
        flushPara(`p${k}`);
        const t = ul ? "ul" : "ol";
        if (listType && listType !== t) flushList(`l${k}`);
        listType = t;
        buf.push(line);
      } else {
        flushList(`l${k}`);
        para.push(line.trim());
      }
    });
    flushList(`l${bi}-end`);
    flushPara(`p${bi}-end`);
  });
  return <div className={className ?? "prose-ysb"}>{nodes}</div>;
}
