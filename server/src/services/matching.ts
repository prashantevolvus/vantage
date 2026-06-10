import { getTrackerById, touchTrackerRefreshed, upsertArticleAndLink } from "../db";
import { fetchGeneralFeeds, fetchTopicFeed, FeedItem } from "./feeds";

export function trackerKeywords(tracker: { name: string; keywords: string }): string[] {
  const raw = tracker.keywords?.trim() ? tracker.keywords : tracker.name;
  return raw
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter((k) => k.length > 1);
}

function matchesKeywords(item: FeedItem, keywords: string[]): boolean {
  const haystack = `${item.title} ${item.snippet}`.toLowerCase();
  return keywords.some((k) => haystack.includes(k));
}

export interface RefreshResult {
  fetched: number;
  matched: number;
  newlyLinked: number;
}

/**
 * Refresh a tracker: pull its Google News topic feed plus general trusted feeds,
 * keyword-match general items, upsert articles and link them to the tracker.
 */
export async function refreshTracker(trackerId: number): Promise<RefreshResult> {
  const tracker = await getTrackerById(trackerId);
  if (!tracker) throw new Error("Tracker not found");
  const keywords = trackerKeywords(tracker);
  const query = tracker.keywords?.trim()
    ? tracker.keywords.split(",").map((k) => k.trim()).filter(Boolean).join(" OR ")
    : tracker.name;

  const [topicItems, generalItems] = await Promise.all([
    fetchTopicFeed(query),
    fetchGeneralFeeds(),
  ]);

  const matchedGeneral = generalItems.filter((it) => matchesKeywords(it, keywords));
  // Topic feed is already query-scoped; keep everything it returns.
  const all = [...topicItems, ...matchedGeneral];

  // De-duplicate by URL.
  const byUrl = new Map<string, FeedItem>();
  for (const item of all) {
    if (!byUrl.has(item.url)) byUrl.set(item.url, item);
  }
  const items = [...byUrl.values()];

  let newlyLinked = 0;
  for (const item of items) {
    try {
      const isNew = await upsertArticleAndLink(trackerId, {
        url: item.url,
        title: item.title.slice(0, 500),
        snippet: item.snippet,
        source: item.source.slice(0, 200),
        publishedAt: item.publishedAt,
      });
      if (isNew) newlyLinked++;
    } catch (err) {
      console.warn("Upsert failed for", item.url, (err as Error).message);
    }
  }

  await touchTrackerRefreshed(trackerId);

  return {
    fetched: topicItems.length + generalItems.length,
    matched: items.length,
    newlyLinked,
  };
}
