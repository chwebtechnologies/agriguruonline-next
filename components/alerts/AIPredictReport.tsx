import { useMemo } from 'react';
import DOMPurify from 'isomorphic-dompurify';
import { marked } from 'marked';

export function AIPredictReport({ markdown }: { markdown: string }) {
  const html = useMemo(() => {
    let parsed: string;
    try {
      parsed = marked.parse(markdown, { gfm: true, async: false });
    } catch {
      return null;
    }

    // RETURN_DOM wraps the sanitized markup in a body element.
    const report = DOMPurify.sanitize(parsed, { RETURN_DOM: true }) as HTMLBodyElement;

    for (const table of report.querySelectorAll('table')) {
      const frame = report.ownerDocument.createElement('div');
      frame.className = 'ai-predict-table';
      frame.tabIndex = 0;
      frame.setAttribute('role', 'region');
      frame.setAttribute('aria-label', 'Report table');
      table.before(frame);
      frame.append(table);
    }

    return report.innerHTML;
  }, [markdown]);

  const className = 'ai-predict-report prose max-w-none select-text text-foreground/90 dark:prose-invert prose-headings:text-foreground prose-strong:text-foreground prose-a:text-brand-blue';
  return html === null
    ? <div className={`${className} whitespace-pre-wrap`}>{markdown}</div>
    : <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
