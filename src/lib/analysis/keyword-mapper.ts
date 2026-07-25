import { loadCompetencyTags } from "@/lib/data/load-yaml";

export interface KeywordRule {
  keywords: string[];
  maps_to: string;
  weight: number;
}

let rulesCache: KeywordRule[] | null = null;
let competencyNameMap: Map<string, string> | null = null;

async function ensureLoaded() {
  if (rulesCache) return;
  const data = await loadCompetencyTags();
  rulesCache = (data as { keyword_mapping_rules?: KeywordRule[] })
    .keyword_mapping_rules ?? [];
  competencyNameMap = new Map(
    data.competencies.map((c) => [c.id, c.name]),
  );
}

export async function mapSentenceToCompetencies(
  sentence: string,
): Promise<
  Array<{ competency_id: string; name: string; confidence: number }>
> {
  await ensureLoaded();
  const found = new Map<string, number>();

  for (const rule of rulesCache!) {
    for (const kw of rule.keywords) {
      if (sentence.includes(kw)) {
        const prev = found.get(rule.maps_to) ?? 0;
        found.set(rule.maps_to, Math.max(prev, rule.weight));
      }
    }
  }

  return [...found.entries()].map(([competency_id, confidence]) => ({
    competency_id,
    name: competencyNameMap!.get(competency_id) ?? competency_id,
    confidence,
  }));
}

export async function getCompetencyName(id: string): Promise<string> {
  await ensureLoaded();
  return competencyNameMap!.get(id) ?? id;
}
