import { fitCardFontSize } from './format';

export type ExportCardKind = 'letter' | 'reflect' | 'suggestion' | 'void';
export type ExportFormat = 'square' | 'portrait';

export interface ExportCardInput {
  kind: ExportCardKind;
  content: string;
  addressedTo?: string;
  question?: string;
  fontFamilySans?: string;
  fontFamilySerif?: string;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const cardParagraphs = (text: string): string =>
  escapeHtml(text)
    .replace(/\n\n/g, '</p><p style="margin-bottom:1em;">')
    .replace(/\n/g, '<br>');

export function buildCardMarkup(
  input: ExportCardInput,
  w: number,
  h: number
): string {
  const portrait = h > w;
  const pad = Math.round(w * 0.1);
  const content = String(input.content || '');
  const sans = input.fontFamilySans || "'Lato', sans-serif";
  const serif = input.fontFamilySerif || "'Cormorant Garamond', Georgia, serif";

  const brandRow = (b: number, color: string) =>
    `<div style="border-top:1px solid #d4cfc8;padding-top:20px;display:flex;justify-content:space-between;align-items:flex-end;width:100%;">
      <div style="font-family:${serif};font-size:${b}px;font-style:italic;color:${color};">a quiet place</div>
      <div style="font-family:${sans};font-size:${Math.round(b * 0.7)}px;font-weight:300;letter-spacing:.12em;color:${color};text-transform:lowercase;">a-quiet-place-app.vercel.app</div>
    </div>`;

  if (input.kind === 'reflect') {
    const qs = portrait ? 26 : 20;
    const as = fitCardFontSize(content.length, portrait ? 32 : 24, portrait);
    return `<div style="width:${w}px;height:${h}px;background:#eef0f0;font-family:${sans};display:flex;flex-direction:column;justify-content:center;align-items:center;padding:${pad}px;box-sizing:border-box;overflow:hidden;">
      <div style="font-size:${qs * 0.72}px;letter-spacing:.28em;text-transform:uppercase;color:#7a9e9f;margin-bottom:${portrait ? 32 : 20}px;font-weight:300;text-align:center;width:100%;">Reflect — a quiet place</div>
      <div style="font-size:${qs}px;font-weight:300;color:#4a5a5a;line-height:1.55;margin-bottom:${portrait ? 40 : 28}px;text-align:center;width:100%;">${escapeHtml(input.question || '')}</div>
      <div style="font-family:${serif};font-size:${as}px;font-style:italic;color:#1a1a1a;line-height:1.8;text-align:center;width:100%;margin-bottom:${portrait ? 40 : 28}px;"><p style="margin-bottom:1em;">${cardParagraphs(content)}</p></div>
      ${brandRow(portrait ? 20 : 16, '#8a9a9a')}
    </div>`;
  }

  if (input.kind === 'suggestion') {
    const bs = fitCardFontSize(content.length, portrait ? 36 : 28, portrait);
    const pd = Math.round(w * 0.12);
    return `<div style="width:${w}px;height:${h}px;background:#f5f0e8;font-family:${serif};display:flex;flex-direction:column;justify-content:center;padding:${pd}px;box-sizing:border-box;overflow:hidden;">
      <div style="font-size:${portrait ? 120 : 80}px;color:#c4a882;line-height:.6;margin-bottom:${portrait ? 60 : 36}px;opacity:.5;">“</div>
      <div style="flex:1;display:flex;align-items:center;font-size:${bs}px;font-style:italic;color:#2a2520;line-height:1.75;"><div>${escapeHtml(content).replace(/\n/g, '<br>')}</div></div>
      ${brandRow(portrait ? 22 : 18, '#9a9490')}
    </div>`;
  }

  const ts = portrait ? 28 : 22;
  const bs = fitCardFontSize(content.length, portrait ? 34 : 26, portrait);
  const rec = input.addressedTo
    ? `A letter to — ${escapeHtml(input.addressedTo)}`
    : 'A letter';

  return `<div style="width:${w}px;height:${h}px;background:#f5f0e8;font-family:${serif};display:flex;flex-direction:column;justify-content:center;align-items:center;padding:${pad}px;box-sizing:border-box;overflow:hidden;">
    <div style="font-family:${sans};font-size:${ts}px;font-weight:300;letter-spacing:.2em;text-transform:uppercase;color:#c4a882;margin-bottom:${portrait ? 48 : 32}px;text-align:center;width:100%;">${rec}</div>
    <div style="font-size:${bs}px;font-style:italic;color:#2a2520;line-height:1.75;text-align:center;width:100%;margin-bottom:${portrait ? 48 : 32}px;"><p style="margin-bottom:1em;">${cardParagraphs(content)}</p></div>
    ${brandRow(portrait ? 22 : 18, '#9a9490')}
  </div>`;
}

export async function downloadCardPng(
  input: ExportCardInput,
  format: ExportFormat,
  filenamePrefix: string
): Promise<void> {
  const { default: html2canvas } = await import('html2canvas');
  const w = 1080;
  const h = format === 'portrait' ? 1920 : 1080;

  const stage = document.createElement('div');
  stage.style.cssText =
    'position:fixed;left:-9999px;top:0;pointer-events:none;z-index:-1;';
  stage.style.width = `${w}px`;
  stage.style.height = `${h}px`;
  stage.innerHTML = buildCardMarkup(input, w, h);
  document.body.appendChild(stage);

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    await new Promise((resolve) => setTimeout(resolve, 120));

    const canvas = await html2canvas(stage, {
      width: w,
      height: h,
      scale: 1,
      useCORS: true,
      backgroundColor: input.kind === 'reflect' ? '#eef0f0' : '#f5f0e8',
      logging: false,
    });

    const link = document.createElement('a');
    link.download = `${filenamePrefix}-${format}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } finally {
    stage.remove();
  }
}
