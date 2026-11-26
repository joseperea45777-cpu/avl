import { NextRequest, NextResponse } from "next/server";
import {
  getConveniosIndex,
  IndexedConvenio,
  normalizeText,
} from "@/lib/convenios";

function scoreItem(
  item: IndexedConvenio,
  normQuery: string,
  tokens: string[]
): number {
  const { normName, normWords, normId, normCategory } = item;

  if (normName === normQuery) return 1000;
  if (normId === normQuery) return 950;

  if (normName.startsWith(`${normQuery} `)) return 900;
  if (normName.startsWith(normQuery)) return 820;

  if (normName.includes(` ${normQuery} `) || normName.endsWith(` ${normQuery}`)) {
    return 760;
  }
  if (normName.includes(normQuery)) return 700;

  const allTokensInName = tokens.every((t) => normName.includes(t));
  if (allTokensInName) {
    const allStartWord = tokens.every((t) =>
      normWords.some((word) => word.startsWith(t))
    );
    if (allStartWord) {
      const firstWordMatches = normWords[0]?.startsWith(tokens[0]);
      return firstWordMatches ? 640 : 580;
    }
    return 500;
  }

  const allTokensAnywhere = tokens.every(
    (t) =>
      normName.includes(t) || normId.includes(t) || normCategory.includes(t)
  );
  if (allTokensAnywhere) {
    return normId.includes(normQuery) ? 450 : 300;
  }

  return 0;
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") ?? "";
  const normalized = normalizeText(query);

  if (normalized.length < 2) {
    return NextResponse.json({ total: 0, results: [] });
  }

  try {
    const index = await getConveniosIndex();
    const tokens = normalized.split(" ").filter(Boolean);

    const scored: Array<{ item: IndexedConvenio; score: number }> = [];

    for (const item of index) {
      const score = scoreItem(item, normalized, tokens);
      if (score > 0) {
        scored.push({ item, score });
      }
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.item.normName.length !== b.item.normName.length) {
        return a.item.normName.length - b.item.normName.length;
      }
      return a.item.normName.localeCompare(b.item.normName, "es");
    });

    const total = scored.length;
    const results = scored.slice(0, 20).map(({ item }) => ({
      idConv: item.idConv,
      name: item.name,
      category: item.category,
    }));

    return NextResponse.json({ total, results });
  } catch {
    return NextResponse.json({ total: 0, results: [] }, { status: 500 });
  }
}
