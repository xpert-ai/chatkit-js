import * as React from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './file-preview.css';

export default function MarkdownPreview({ text }: { text: string }) {
  return (
    <article className="workspace-markdown file-document-preview h-full overflow-auto bg-background text-foreground">
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          // A saved file isn't a trusted origin for fetching embedded resources.
          img: ({ alt }) => <>{alt}</>,
          a: ({ href, children }) =>
            href ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <>{children}</>
            ),
        }}
      >
        {text}
      </Markdown>
    </article>
  );
}
