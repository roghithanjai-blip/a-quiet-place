import React from 'react';
import { splitParagraphs } from '@/lib/format';

export function RichParagraphs({ text }: { text: string }) {
  const paragraphs = splitParagraphs(text);
  return (
    <>
      {paragraphs.map((paragraph, pIdx) => {
        const lines = paragraph.split('\n');
        return (
          <p key={pIdx}>
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {line}
                {lIdx < lines.length - 1 ? <br /> : null}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}
