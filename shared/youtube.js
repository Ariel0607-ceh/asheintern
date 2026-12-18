const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "www.youtube-nocookie.com", "youtube-nocookie.com"]);

export function youtubeEmbedUrl(value) {
  if (!value) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;

  let id;
  if (url.hostname === "youtu.be") {
    id = url.pathname.split("/")[1];
  } else if (youtubeHosts.has(url.hostname)) {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else id = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/)?.[1];
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id || "")
    ? `https://www.youtube-nocookie.com/embed/${id}?playsinline=1`
    : null;
}
