import { fitCardFontSize } from '@/lib/format';
import type { ExportCardKind } from '@/lib/card-render';
import { RichParagraphs } from './RichParagraphs';

export function CardPreview({
  kind,
  content,
  addressedTo,
  question,
  width,
  height,
}: {
  kind: ExportCardKind;
  content: string;
  addressedTo?: string;
  question?: string;
  width: number;
  height: number;
}) {
  const portrait = height > width;
  const pad = Math.round(width * 0.1);
  const sans = "'DM Sans', system-ui, sans-serif";
  const serif = "'DM Serif Display', Georgia, serif";

  const renderBrandRow = (b: number, color: string) => (
    <div
      style={{
        borderTop: '1px solid #d4cfc8',
        paddingTop: '20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        width: '100%',
      }}
    >
      <div
        style={{
          fontFamily: serif,
          fontSize: `${b}px`,
          fontStyle: 'italic',
          color,
        }}
      >
        a quiet place
      </div>
      <div
        style={{
          fontFamily: sans,
          fontSize: `${Math.round(b * 0.7)}px`,
          fontWeight: 300,
          letterSpacing: '.12em',
          color,
          textTransform: 'lowercase',
        }}
      >
        a-quiet-place-app.vercel.app
      </div>
    </div>
  );

  if (kind === 'reflect') {
    const qs = portrait ? 26 : 20;
    const as = fitCardFontSize(content.length, portrait ? 32 : 24, portrait);
    return (
      <div
        style={{
          width: `${width}px`,
          height: `${height}px`,
          background: '#eef0f0',
          fontFamily: sans,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: `${pad}px`,
          boxSizing: 'border-box',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            fontSize: `${qs * 0.72}px`,
            letterSpacing: '.28em',
            textTransform: 'uppercase',
            color: '#7a9e9f',
            marginBottom: `${portrait ? 32 : 20}px`,
            fontWeight: 300,
            textAlign: 'center',
            width: '100%',
          }}
        >
          Reflect — a quiet place
        </div>
        <div
          style={{
            fontSize: `${qs}px`,
            fontWeight: 300,
            color: '#4a5a5a',
            lineHeight: 1.55,
            marginBottom: `${portrait ? 40 : 28}px`,
            textAlign: 'center',
            width: '100%',
          }}
        >
          {question || ''}
        </div>
        <div
          style={{
            fontFamily: serif,
            fontSize: `${as}px`,
            fontStyle: 'italic',
            color: '#1a1a1a',
            lineHeight: 1.8,
            textAlign: 'center',
            width: '100%',
            marginBottom: `${portrait ? 40 : 28}px`,
          }}
        >
          <RichParagraphs text={content} />
        </div>
        {renderBrandRow(portrait ? 20 : 16, '#8a9a9a')}
      </div>
    );
  }

  if (kind === 'suggestion') {
    const bs = fitCardFontSize(content.length, portrait ? 36 : 28, portrait);
    const pd = Math.round(width * 0.12);
    return (
      <div
        style={{
          width: `${width}px`,
          height: `${height}px`,
          background: '#f5f0e8',
          fontFamily: serif,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: `${pd}px`,
          boxSizing: 'border-box',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            fontSize: `${portrait ? 120 : 80}px`,
            color: '#c4a882',
            lineHeight: 0.6,
            marginBottom: `${portrait ? 60 : 36}px`,
            opacity: 0.5,
          }}
        >
          “
        </div>
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            fontSize: `${bs}px`,
            fontStyle: 'italic',
            color: '#2a2520',
            lineHeight: 1.75,
          }}
        >
          <div>
            <RichParagraphs text={content} />
          </div>
        </div>
        {renderBrandRow(portrait ? 22 : 18, '#9a9490')}
      </div>
    );
  }

  const ts = portrait ? 28 : 22;
  const bs = fitCardFontSize(content.length, portrait ? 34 : 26, portrait);
  const rec = addressedTo ? `A letter to — ${addressedTo}` : 'A letter';

  return (
    <div
      style={{
        width: `${width}px`,
        height: `${height}px`,
        background: '#f5f0e8',
        fontFamily: serif,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: `${pad}px`,
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          fontFamily: sans,
          fontSize: `${ts}px`,
          fontWeight: 300,
          letterSpacing: '.2em',
          textTransform: 'uppercase',
          color: '#c4a882',
          marginBottom: `${portrait ? 48 : 32}px`,
          textAlign: 'center',
          width: '100%',
        }}
      >
        {rec}
      </div>
      <div
        style={{
          fontSize: `${bs}px`,
          fontStyle: 'italic',
          color: '#2a2520',
          lineHeight: 1.75,
          textAlign: 'center',
          width: '100%',
          marginBottom: `${portrait ? 48 : 32}px`,
        }}
      >
        <RichParagraphs text={content} />
      </div>
      {renderBrandRow(portrait ? 22 : 18, '#9a9490')}
    </div>
  );
}
