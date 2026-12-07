import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownMessageRendererProps {
  content: string;
  isStreaming?: boolean;
  className?: string;
}

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

export function sanitizeMarkdownUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase()) ? trimmed : '';
  } catch {
    return '';
  }
}

/**
 * Safely closes incomplete Markdown tokens while a response is actively streaming
 * so partial bold markers or code fences do not expose raw syntax mid-stream.
 */
export function prepareMarkdownForRender(rawContent: string, isStreaming = false): string {
  const normalized = (rawContent || '').replace(/\r\n/g, '\n');
  if (!isStreaming) return normalized;

  let result = normalized;

  // Close an unclosed fenced code block while streaming
  const fenceMatches = result.match(/```/g);
  if (fenceMatches && fenceMatches.length % 2 === 1) {
    result += '\n```';
  }

  // Close trailing unclosed inline code backtick on the last line
  const lastNewline = result.lastIndexOf('\n');
  const tailLine = result.slice(lastNewline + 1);
  const backticksOnTail = (tailLine.match(/`/g) || []).length;
  if (backticksOnTail % 2 === 1 && !tailLine.includes('```')) {
    result += '`';
  }

  // Close trailing unclosed **bold** marker on the last line
  const boldMarkersOnTail = (tailLine.match(/\*\*/g) || []).length;
  if (boldMarkersOnTail % 2 === 1) {
    result += '**';
  }

  return result;
}

const NOTICE_PREFIX_REGEX =
  /^(important|note|notice|warning|caution|tip|key takeaway|summary|conclusion)\s*:/i;

function extractNodePlainText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractNodePlainText).join('');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodePlainText(node.props.children);
  }
  return '';
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="font-heading text-base sm:text-[17px] font-bold text-amber-300 tracking-tight mt-2 mb-2.5 pb-1.5 border-b border-amber-500/25 first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="font-heading text-sm sm:text-[15px] font-bold text-slate-100 tracking-tight mt-4 mb-2 pb-1 border-b border-slate-700/60 first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="font-heading text-[13px] sm:text-sm font-semibold text-amber-200 mt-3 mb-1.5 first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="font-heading text-xs sm:text-[13px] font-semibold text-slate-100 uppercase tracking-wide mt-2.5 mb-1 first:mt-0">
      {children}
    </h4>
  ),
  h5: ({ children }) => (
    <h5 className="font-heading text-xs font-semibold text-slate-200 mt-2 mb-1 first:mt-0">
      {children}
    </h5>
  ),
  h6: ({ children }) => (
    <h6 className="font-heading text-[11px] font-semibold text-slate-300 uppercase tracking-wider mt-2 mb-1 first:mt-0">
      {children}
    </h6>
  ),
  p: ({ children }) => {
    const plain = extractNodePlainText(children).trim();
    if (NOTICE_PREFIX_REGEX.test(plain)) {
      const isWarning = /^(warning|caution)\s*:/i.test(plain);
      return (
        <div
          className={`my-2.5 px-3 py-2 rounded-r-lg border-l-2 text-xs sm:text-[13.5px] leading-relaxed ${
            isWarning
              ? 'bg-rose-500/10 border-rose-400 text-rose-100'
              : 'bg-amber-500/10 border-amber-400 text-slate-100'
          }`}
        >
          {children}
        </div>
      );
    }
    return (
      <p className="my-2 text-xs sm:text-[13.5px] leading-relaxed text-slate-200 first:mt-0 last:mb-0">
        {children}
      </p>
    );
  },
  strong: ({ children }) => (
    <strong className="font-semibold text-white">{children}</strong>
  ),
  em: ({ children }) => (
    <em className="italic text-slate-300">{children}</em>
  ),
  del: ({ children }) => (
    <del className="line-through text-slate-400">{children}</del>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 my-2 space-y-1.5 marker:text-amber-400">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 my-2 space-y-1.5 marker:text-amber-400 marker:font-semibold">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="text-xs sm:text-[13.5px] leading-relaxed text-slate-200 pl-0.5 [&>p]:my-0.5 [&>ul]:my-1 [&>ol]:my-1">
      {children}
    </li>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-2.5 pl-3.5 pr-3 py-2 border-l-2 border-amber-500/60 bg-slate-900/60 rounded-r-lg text-slate-300 italic [&>p]:my-0.5">
      {children}
    </blockquote>
  ),
  a: ({ href, children }) => {
    const safeHref = sanitizeMarkdownUrl(href || '');
    if (!safeHref) {
      return <span className="text-slate-300 underline decoration-slate-600">{children}</span>;
    }
    const isExternal = /^https?:/i.test(safeHref);
    return (
      <a
        href={safeHref}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="text-amber-300 hover:text-amber-200 underline underline-offset-2 decoration-amber-500/50 break-words transition-colors"
      >
        {children}
      </a>
    );
  },
  pre: ({ children }) => (
    <pre className="my-2.5 p-3 rounded-xl bg-[#0b0e16] border border-slate-700/80 overflow-x-auto text-[11.5px] font-mono text-slate-200 leading-relaxed [&_code]:bg-transparent [&_code]:border-0 [&_code]:p-0 [&_code]:text-slate-200">
      {children}
    </pre>
  ),
  code: ({ className, children }) => {
    const isBlockCode = Boolean(className && className.includes('language-'));
    if (isBlockCode) {
      return <code className={`font-mono text-[11.5px] text-slate-200 ${className}`}>{children}</code>;
    }
    // Check if rendered inside <pre> (multi-line block without language tag) vs inline code
    const text = extractNodePlainText(children);
    if (text.includes('\n')) {
      return <code className="font-mono text-[11.5px] text-slate-200">{children}</code>;
    }
    return (
      <code className="font-mono text-[11.5px] bg-slate-900/90 text-amber-200 border border-slate-700/70 px-1.5 py-0.5 rounded">
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-xl border border-slate-700/80 bg-[#0d111a]">
      <table className="w-full text-left border-collapse text-xs">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-slate-900/90 text-amber-300 text-[11px] uppercase tracking-wider font-semibold">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-slate-800/80">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="hover:bg-slate-800/35 transition-colors">{children}</tr>
  ),
  th: ({ children }) => (
    <th className="px-3 py-2 font-semibold border-b border-slate-700/80 whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3 py-2 text-slate-200 align-top leading-relaxed">
      {children}
    </td>
  ),
  hr: () => <hr className="my-3 border-slate-700/60" />,
};

export const MarkdownMessageRenderer: React.FC<MarkdownMessageRendererProps> = ({
  content,
  isStreaming = false,
  className = '',
}) => {
  const preparedContent = prepareMarkdownForRender(content, isStreaming);

  return (
    <div className={`darx-markdown-content break-words ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={sanitizeMarkdownUrl}
        components={markdownComponents}
      >
        {preparedContent}
      </ReactMarkdown>
    </div>
  );
};
