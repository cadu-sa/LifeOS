/**
 * Multi-source automatic cover poster lookup (100% client-side, free, no API keys needed):
 * - Animes / Mangás / Manhwas / Manhuas: AniList GraphQL API
 * - Livros: Google Books API -> Open Library API
 * - Filmes: iTunes Search API (high-res poster) -> Wikipedia API
 * - Séries / Doramas: TVMaze API -> iTunes TV API -> Wikipedia API
 */

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';

const ANILIST_TYPED_QUERY = `
query ($search: String, $type: MediaType) {
  Media(search: $search, type: $type, sort: SEARCH_MATCH) {
    coverImage {
      extraLarge
      large
    }
  }
}
`;

const ANILIST_ANY_QUERY = `
query ($search: String) {
  Media(search: $search, sort: SEARCH_MATCH) {
    coverImage {
      extraLarge
      large
    }
  }
}
`;

async function fetchAniListCover(title: string, hint?: string): Promise<string | null> {
  const lowerHint = (hint || '').toLowerCase();
  const preferredType: 'ANIME' | 'MANGA' | null =
    lowerHint.includes('anime') &&
    !lowerHint.includes('mangá') &&
    !lowerHint.includes('manga') &&
    !lowerHint.includes('manhwa') &&
    !lowerHint.includes('manhua')
      ? 'ANIME'
      : lowerHint.includes('mangá') ||
        lowerHint.includes('manga') ||
        lowerHint.includes('manhwa') ||
        lowerHint.includes('manhua')
      ? 'MANGA'
      : null;

  const query = preferredType ? ANILIST_TYPED_QUERY : ANILIST_ANY_QUERY;
  const variables = preferredType ? { search: title, type: preferredType } : { search: title };

  try {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: { Media?: { coverImage?: { extraLarge?: string; large?: string } } };
    };
    const cover = json.data?.Media?.coverImage;
    return cover?.large || cover?.extraLarge || null;
  } catch {
    return null;
  }
}

async function fetchGoogleBooksCover(title: string, author?: string): Promise<string | null> {
  try {
    const q = author ? `intitle:${title} inauthor:${author}` : title;
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      items?: Array<{
        volumeInfo?: {
          imageLinks?: { thumbnail?: string; smallThumbnail?: string; medium?: string; large?: string };
        };
      }>;
    };

    for (const item of json.items || []) {
      const links = item.volumeInfo?.imageLinks;
      const raw = links?.large || links?.medium || links?.thumbnail || links?.smallThumbnail;
      if (raw) {
        return raw.replace(/^http:\/\//i, 'https://').replace('&edge=curl', '');
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchOpenLibraryCover(title: string, author?: string): Promise<string | null> {
  try {
    const params = new URLSearchParams({ title, limit: '5' });
    if (author) params.set('author', author);
    const res = await fetch(`https://openlibrary.org/search.json?${params.toString()}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { docs?: Array<{ cover_i?: number }> };
    const found = (json.docs || []).find((d) => typeof d.cover_i === 'number');
    if (!found?.cover_i) return null;
    return `https://covers.openlibrary.org/b/id/${found.cover_i}-L.jpg`;
  } catch {
    return null;
  }
}

async function fetchITunesCover(
  title: string,
  media: 'movie' | 'tvShow'
): Promise<string | null> {
  try {
    const entity = media === 'movie' ? 'movie' : 'tvSeason';
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      title
    )}&media=${media}&entity=${entity}&limit=5`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: Array<{ artworkUrl100?: string; artworkUrl60?: string }>;
    };
    const art = json.results?.[0]?.artworkUrl100 || json.results?.[0]?.artworkUrl60;
    if (!art) return null;
    // Upgrade thumbnail to crisp 600x900 poster
    return art.replace(/\d+x\d+bb/i, '600x900bb');
  } catch {
    return null;
  }
}

async function fetchTVMazeCover(title: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(title)}`
    );
    if (!res.ok) return null;
    const list = (await res.json()) as Array<{
      show?: { image?: { original?: string; medium?: string } };
    }>;
    for (const item of list || []) {
      const img = item.show?.image?.original || item.show?.image?.medium;
      if (img) return img;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchWikipediaCover(
  title: string,
  suffixHint?: string,
  lang: 'en' | 'pt' = 'en'
): Promise<string | null> {
  try {
    const searchQuery = suffixHint ? `${title} ${suffixHint}` : title;
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      searchQuery
    )}&gsrlimit=4&prop=pageimages&piprop=thumbnail&pithumbsize=600&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      query?: { pages?: Record<string, { index?: number; thumbnail?: { source?: string } }> };
    };
    const pages = Object.values(json.query?.pages || {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    for (const p of pages) {
      if (p.thumbnail?.source) return p.thumbnail.source;
    }
    return null;
  } catch {
    return null;
  }
}

export interface MediaCoverQuery {
  title: string;
  category?: string;
  creator?: string;
  tags?: string[];
}

export async function fetchMediaCover({
  title,
  category = '',
  creator = '',
  tags = [],
}: MediaCoverQuery): Promise<string | null> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;

  const combinedHint = `${category} ${creator} ${tags.join(' ')}`.toLowerCase();

  // 1. Livros
  if (combinedHint.includes('livro') || combinedHint.includes('book')) {
    const cleanAuthor = creator && !/^\d{4}/.test(creator) ? creator.trim() : undefined;
    return (
      (await fetchGoogleBooksCover(cleanTitle, cleanAuthor)) ||
      (await fetchOpenLibraryCover(cleanTitle, cleanAuthor)) ||
      (await fetchGoogleBooksCover(cleanTitle)) ||
      (await fetchWikipediaCover(cleanTitle, 'book', 'pt')) ||
      (await fetchWikipediaCover(cleanTitle, 'book', 'en'))
    );
  }

  // 2. Doramas / K-Dramas / J-Dramas / C-Dramas
  if (
    combinedHint.includes('dorama') ||
    combinedHint.includes('kdrama') ||
    combinedHint.includes('k-drama') ||
    combinedHint.includes('jdrama') ||
    combinedHint.includes('cdrama')
  ) {
    return (
      (await fetchTVMazeCover(cleanTitle)) ||
      (await fetchWikipediaCover(cleanTitle, 'TV series', 'en')) ||
      (await fetchWikipediaCover(cleanTitle, 'série de televisão', 'pt')) ||
      (await fetchITunesCover(cleanTitle, 'tvShow'))
    );
  }

  // 3. Séries
  if (combinedHint.includes('série') || combinedHint.includes('serie') || combinedHint.includes('tv')) {
    return (
      (await fetchTVMazeCover(cleanTitle)) ||
      (await fetchITunesCover(cleanTitle, 'tvShow')) ||
      (await fetchWikipediaCover(cleanTitle, 'TV series', 'en')) ||
      (await fetchWikipediaCover(cleanTitle, 'série', 'pt'))
    );
  }

  // 4. Filmes & Documentários
  if (
    combinedHint.includes('filme') ||
    combinedHint.includes('movie') ||
    combinedHint.includes('documentário') ||
    combinedHint.includes('documentario')
  ) {
    return (
      (await fetchITunesCover(cleanTitle, 'movie')) ||
      (await fetchWikipediaCover(cleanTitle, 'film', 'en')) ||
      (await fetchWikipediaCover(cleanTitle, 'filme', 'pt'))
    );
  }

  // 5. Animes / Mangás / Manhwas / Manhuas
  if (
    combinedHint.includes('anime') ||
    combinedHint.includes('mangá') ||
    combinedHint.includes('manga') ||
    combinedHint.includes('manhwa') ||
    combinedHint.includes('manhua')
  ) {
    return (
      (await fetchAniListCover(cleanTitle, combinedHint)) ||
      (await fetchWikipediaCover(cleanTitle, 'manga', 'en'))
    );
  }

  // 6. Generic fallback cascade for Blogs, Ensaios, Podcasts or custom categories
  return (
    (await fetchGoogleBooksCover(cleanTitle)) ||
    (await fetchITunesCover(cleanTitle, 'movie')) ||
    (await fetchTVMazeCover(cleanTitle)) ||
    (await fetchAniListCover(cleanTitle, combinedHint)) ||
    (await fetchWikipediaCover(cleanTitle, undefined, 'en'))
  );
}
