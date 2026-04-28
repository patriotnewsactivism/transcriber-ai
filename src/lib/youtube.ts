export function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:v=|\/embed\/|\/shorts\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  ]
  for (const p of patterns) {
    const m = url.match(p)
    if (m) return m[1]
  }
  return null
}

export async function fetchYouTubeOEmbed(url: string) {
  const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`)
  if (!r.ok) throw new Error('oEmbed failed')
  return r.json() as Promise<{ title: string; author_name: string; thumbnail_url: string }>
}
