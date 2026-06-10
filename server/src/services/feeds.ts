import Parser from "rss-parser";
import { config } from "../config";
import { DEFAULT_SOURCES, googleNewsSearchUrl } from "../sources";

const parser = new Parser({
  timeout: 15000,
  headers: { "User-Agent": "VantageNewsTracker/1.0 (+https://github.com)" },
});

export interface FeedItem {
  url: string;
  title: string;
  snippet: string;
  source: string;
  publishedAt: Date | null;
}

interface CacheEntry {
  fetchedAt: number;
  items: FeedItem[];
}

const cache = new Map<string, CacheEntry>();

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchFeed(url: string, sourceName: string): Promise<FeedItem[]> {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.fetchedAt < config.feedCacheTtlMs) {
    return cached.items;
  }
  try {
    const feed = await parser.parseURL(url);
    const items: FeedItem[] = (feed.items || [])
      .filter((it) => it.link && it.title)
      .map((it) => {
        // Google News titles look like "Headline - Outlet"; recover the outlet name.
        let source = sourceName;
        let title = it.title!.trim();
        if (sourceName === "Google News") {
          const sep = title.lastIndexOf(" - ");
          if (sep > 0) {
            source = title.slice(sep + 3).trim();
            title = title.slice(0, sep).trim();
          }
        }
        return {
          url: it.link!.trim(),
          title,
          snippet: stripHtml(it.contentSnippet || it.content || "").slice(0, 500),
          source,
          publishedAt: it.isoDate ? new Date(it.isoDate) : it.pubDate ? new Date(it.pubDate) : null,
        };
      });
    cache.set(url, { fetchedAt: Date.now(), items });
    return items;
  } catch (err) {
    console.warn(`Feed failed: ${sourceName} (${url}):`, (err as Error).message);
    return [];
  }
}

/** Fetch all default general-news feeds (cached). */
export async function fetchGeneralFeeds(): Promise<FeedItem[]> {
  const results = await Promise.all(DEFAULT_SOURCES.map((s) => fetchFeed(s.url, s.name)));
  return results.flat();
}

/** Fetch a Google News RSS search for the tracker's query (cached). */
export async function fetchTopicFeed(query: string): Promise<FeedItem[]> {
  return fetchFeed(googleNewsSearchUrl(query), "Google News");
}
