const merchants = ['pacotes', 'banners', 'cosmeticos'];
const media = merchants.flatMap(id => [`/shop/${id}.mp4`, `/music/${id}.mp3`]);
const sources = new Map<string, string>();
let loading: Promise<unknown> | undefined;

/** Keep compressed media for the page lifetime, including videos whose players request byte ranges. */
export function preloadMerchantMedia(): Promise<unknown> {
  return loading ??= Promise.all(media.map(async url => {
    try {
      const response = await fetch(url);
      if (response.ok) sources.set(url, URL.createObjectURL(await response.blob()));
    } catch {
      // The scene can still try the original URL after a transient failure.
    }
  }));
}

export function merchantMediaSource(url: string): string {
  return sources.get(url) ?? url;
}
