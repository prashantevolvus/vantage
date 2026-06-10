// Default trusted, freely available RSS feeds.
// These are scanned on every tracker refresh and matched against tracker keywords.
// Add or remove feeds freely — anything rss-parser can read works.

export interface FeedSource {
  name: string;
  url: string;
  category: string;
}

export const DEFAULT_SOURCES: FeedSource[] = [
  { name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml", category: "world" },
  { name: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml", category: "business" },
  { name: "BBC Technology", url: "https://feeds.bbci.co.uk/news/technology/rss.xml", category: "tech" },
  { name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml", category: "world" },
  { name: "NPR News", url: "https://feeds.npr.org/1001/rss.xml", category: "world" },
  { name: "The Guardian World", url: "https://www.theguardian.com/world/rss", category: "world" },
  { name: "The Guardian Tech", url: "https://www.theguardian.com/uk/technology/rss", category: "tech" },
  { name: "The Hindu", url: "https://www.thehindu.com/news/national/feeder/default.rss", category: "india" },
  { name: "Economic Times", url: "https://economictimes.indiatimes.com/rssfeedstopstories.cms", category: "india" },
  { name: "TechCrunch", url: "https://techcrunch.com/feed/", category: "tech" },
  { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index", category: "tech" },
  { name: "CNBC Top News", url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114", category: "business" },
  { name: "ESPN", url: "https://www.espn.com/espn/rss/news", category: "sport" },
  { name: "Sky Sports", url: "https://www.skysports.com/rss/12040", category: "sport" },
];

// Google News RSS search gives highly relevant per-topic results from thousands of outlets.
export function googleNewsSearchUrl(query: string): string {
  return `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
}
