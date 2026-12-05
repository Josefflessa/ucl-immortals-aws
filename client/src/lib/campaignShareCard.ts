import { toBlob } from 'html-to-image';

export function campaignShareFilename(teamName: string, isChampion: boolean): string {
  const slug = teamName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'clube';
  return `ucl-immortals-${isChampion ? 'campeao-' : ''}${slug}.png`;
}

export async function shareElementAsPng(
  element: HTMLElement,
  filename: string,
  text: string,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (document.fonts?.ready) await document.fonts.ready.catch(() => undefined);
  const blob = await toBlob(element, {
    pixelRatio: 2,
    backgroundColor: '#0B0E17',
    // Skip broken external images instead of failing the whole export.
    imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  });
  if (!blob) throw new Error('png_export_failed');

  const file = new File([blob], filename, { type: 'image/png' });
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'UCL Immortals', text });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    }
  }

  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5_000);
  return 'downloaded';
}
