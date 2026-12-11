// Backend ile konuşan yardımcılar ve veri tipleri (yalnızca sunucu bileşenlerinde kullanılır).

export type TagLabel = { slug: string; label: string };

export type Item = {
  id: number;
  source: string;
  type: "paper" | "news";
  external_id: string;
  title: string;
  summary: string | null;
  authors: string[];
  url: string;
  pdf_url: string | null;
  doi: string | null;
  image_url: string | null;
  has_references: boolean;
  version: string | null;
  categories: string[];
  tags: string[];
  tag_labels: TagLabel[];
  published_at: string | null;
  updated_at: string | null;
  citation_count: number | null;
  influential_citation_count: number | null;
  fetched_at: string;
};

export type HomeData = {
  featured: Item | null;
  papers: Item[];
  top_cited: Item | null;
  news: Item[];
  last_updated: string | null;
  refresh_minutes: number;
};

export type SearchData = {
  items: Item[];
  total: number;
  counts: { paper: number; news: number };
  page: number;
  page_size: number;
};

export type RelatedItem = Item & { relation: "same_author" | "same_topic" };
export type DetailData = { item: Item; related: RelatedItem[]; news: Item[] };
export type TagCount = { slug: string; label: string; count: number };
export type SourceCount = { name: string; type: "paper" | "news"; count: number };

const API_URL = process.env.API_URL || "http://localhost:8000";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Params = Record<string, string | number | string[] | undefined>;

export async function apiGet<T>(path: string, params: Params = {}): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "") continue;
    for (const one of Array.isArray(v) ? v : [v]) qs.append(k, String(one));
  }
  const url = `${API_URL}${path}${qs.size ? `?${qs}` : ""}`;
  let res: Response;
  try {
    res = await fetch(url, { next: { revalidate: 60 } });
  } catch {
    throw new ApiError(0, "Backend'e ulaşılamadı");
  }
  if (!res.ok) throw new ApiError(res.status, `API hatası: ${res.status}`);
  return res.json() as Promise<T>;
}
