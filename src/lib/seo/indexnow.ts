/** IndexNow: avisa Bing/Yandex na hora que páginas novas entram. */
export const INDEXNOW_KEY = "b64943c1ed576f3961a738d0351fc02c";
export async function pingIndexNow(urls: string[]) {
  if (!urls.length) return;
  try {
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        host: "vecorion.netlify.app",
        key: INDEXNOW_KEY,
        keyLocation: `https://vecorion.netlify.app/${INDEXNOW_KEY}.txt`,
        urlList: urls.slice(0, 10000),
      }),
    });
  } catch {}
}
