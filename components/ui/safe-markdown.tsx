"use client";

import type { ReactNode } from "react";

/**
 * Renderizador mínimo e seguro de Markdown para respostas do Assistente.
 * Não usa dangerouslySetInnerHTML nem dependências externas; suporta negrito,
 * itálico, código inline, links seguros (http/https/relativos), listas e quebras de linha.
 */
function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  );
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Tokeniza links [label](url), negrito **text**, itálico *text* e código `code`
  const tokenRegex =
    /(\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\n]+)\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-${partIdx++}`;
    if (match[2] !== undefined && match[3] !== undefined) {
      const label = match[2];
      const href = match[3];
      if (isSafeHref(href)) {
        const external = href.startsWith("http");
        nodes.push(
          <a
            key={key}
            href={href}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className="font-semibold text-ink underline decoration-accent/70 underline-offset-3 transition-colors hover:decoration-accent"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(label);
      }
    } else if (match[4] !== undefined) {
      nodes.push(
        <strong key={key} className="font-semibold text-ink">
          {match[4]}
        </strong>,
      );
    } else if (match[5] !== undefined) {
      nodes.push(
        <em key={key} className="italic">
          {match[5]}
        </em>,
      );
    } else if (match[6] !== undefined) {
      nodes.push(
        <code
          key={key}
          className="rounded border border-border-subtle bg-subtle px-1 py-0.5 font-mono text-xs text-ink"
        >
          {match[6]}
        </code>,
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function SafeMarkdown({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];

  let listType: "ul" | "ol" | null = null;
  let listItems: ReactNode[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const blockIdx = blocks.length;
    blocks.push(
      <p key={`p-${blockIdx}`} className="leading-[1.6]">
        {paragraphLines.map((line, i) => (
          <span key={`pl-${blockIdx}-${i}`}>
            {i > 0 && <br />}
            {renderInline(line, `p-${blockIdx}-${i}`)}
          </span>
        ))}
      </p>,
    );
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listType || listItems.length === 0) return;
    const blockIdx = blocks.length;
    if (listType === "ul") {
      blocks.push(
        <ul key={`ul-${blockIdx}`} className="list-disc space-y-1.5 pl-5">
          {listItems}
        </ul>,
      );
    } else {
      blocks.push(
        <ol key={`ol-${blockIdx}`} className="list-decimal space-y-1.5 pl-5">
          {listItems}
        </ol>,
      );
    }
    listType = null;
    listItems = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      blocks.push(
        <p key={`h-${i}`} className="pt-1 font-semibold text-ink">
          {renderInline(headingMatch[1], `h-${i}`)}
        </p>,
      );
      continue;
    }

    const ulMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      if (listType === "ol") flushList();
      listType = "ul";
      listItems.push(
        <li key={`li-${i}`} className="leading-[1.6]">
          {renderInline(ulMatch[1], `ul-${i}`)}
        </li>,
      );
      continue;
    }

    const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      if (listType === "ul") flushList();
      listType = "ol";
      listItems.push(
        <li key={`li-${i}`} className="leading-[1.6]">
          {renderInline(olMatch[1], `ol-${i}`)}
        </li>,
      );
      continue;
    }

    flushList();
    paragraphLines.push(rawLine);
  }

  flushParagraph();
  flushList();

  return <div className={`space-y-3 text-sm text-ink ${className}`}>{blocks}</div>;
}
