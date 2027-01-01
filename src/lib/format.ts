export function timeAgo(dateStr: string): string {
  const ms = new Date(dateStr).getTime();
  if (Number.isNaN(ms)) return '';
  const diff = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)}d`;
  return `${Math.floor(diff / 2592000)}mo`;
}

export function formatAdminDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return (
    d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }) +
    ' · ' +
    d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    })
  );
}

export function splitParagraphs(text: string): string[] {
  return String(text || '').split(/\n{2,}/);
}

export function fitCardFontSize(
  contentLength: number,
  base: number,
  isPortrait: boolean
): number {
  const scaledLength = contentLength / (isPortrait ? 1.7 : 1);
  if (scaledLength > 1400) return Math.round(base * 0.5);
  if (scaledLength > 1000) return Math.round(base * 0.6);
  if (scaledLength > 700) return Math.round(base * 0.72);
  if (scaledLength > 450) return Math.round(base * 0.85);
  return base;
}
