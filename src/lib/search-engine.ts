import type { Category, Product, ProductType, Subcategory } from "./types";

const SYNONYM_GROUPS: string[][] = [
  ["necklace", "necklaces", "necklet", "necklets", "collar", "choker", "haar", "mala"],
  ["bangle", "bangles", "kangan", "choodi", "chudi"],
  ["kada", "kadas", "kara"],
  ["ring", "rings", "angoothi"],
  ["pendant", "pendants", "locket", "lockets"],
  ["earring", "earrings", "jhumka", "jhumkas", "stud", "studs", "bali", "tops"],
  ["bracelet", "bracelets", "cuff"],
  ["mangalsutra", "dollar", "tali", "black beads"],
  ["gents", "men", "mens", "man", "male", "boy", "boys", "groom", "his"],
  ["ladies", "women", "womens", "woman", "female", "girl", "girls", "her", "bride", "bridal"],
  ["both", "unisex", "couple"],
  ["22kt", "22k", "22karat", "916", "hallmark", "hallmarked"],
  ["18kt", "18k", "18karat", "750"],
  ["14kt", "14k", "585"],
  ["rock", "stone", "stones", "gem", "gems", "gemstone", "gemstones"],
  ["diamond", "diamonds", "solitaire", "pave", "pavé", "ad"],
  ["ruby", "rubies", "crimson", "red", "maroon"],
  ["emerald", "emeralds", "panna", "green", "mint", "aqua"],
  ["amethyst", "lavender", "purple", "violet"],
  ["onyx", "black", "noir", "midnight"],
  ["rose", "pink", "blush"],
  ["yellow", "gold", "sona"],
  ["white", "silver", "platinum", "rhodium"],
  ["two-tone", "dual-tone", "dualtone", "twotone"],
  ["floral", "flower", "camellia", "blossom", "lotus", "jasmine", "dahlia"],
  ["evil-eye", "evileye", "nazar"],
  ["navratna", "navaratna", "nine-gem"],
];

const SYNONYM_MAP = new Map<string, Set<string>>();
for (const group of SYNONYM_GROUPS) {
  const expanded = new Set(group);
  for (const term of group) {
    const existing = SYNONYM_MAP.get(term);
    if (existing) {
      for (const t of group) existing.add(t);
    } else {
      SYNONYM_MAP.set(term, new Set(expanded));
    }
  }
}

function stemToken(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) return token.slice(0, -3) + "y";
  if (token.length > 4 && token.endsWith("es")) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (al === 0) return bl;
  if (bl === 0) return al;
  if (Math.abs(al - bl) > 2) return 3;

  const prev = new Array<number>(bl + 1);
  const curr = new Array<number>(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;

  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= bl; j++) prev[j] = curr[j];
  }
  return prev[bl];
}

function parseGramsFromText(text: string | undefined): number | null {
  if (!text) return null;
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)\b/i);
  if (m) return parseFloat(m[1]);
  const numOnly = text.match(/^\s*(\d+(?:\.\d+)?)\s*$/);
  return numOnly ? parseFloat(numOnly[1]) : null;
}

interface WeightFilter {
  mode: "exact" | "under" | "above" | "range";
  target: number;
  min?: number;
  max?: number;
}

function extractWeightIntent(query: string): {
  weightFilter: WeightFilter | null;
  cleanedQuery: string;
} {
  const q = query.toLowerCase();

  // Range: "10 to 20 gram" or "10-20g"
  const rangeMatch = q.match(
    /(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)\b/
  );
  if (rangeMatch) {
    const a = parseFloat(rangeMatch[1]);
    const b = parseFloat(rangeMatch[2]);
    return {
      weightFilter: {
        mode: "range",
        target: (a + b) / 2,
        min: Math.min(a, b),
        max: Math.max(a, b),
      },
      cleanedQuery: q.replace(rangeMatch[0], " ").trim(),
    };
  }

  // Under / below: "under 5 gram" / "below 10g"
  const underMatch = q.match(
    /\b(?:under|below|less than|upto|up to|<)\s*(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)?\b/
  );
  if (underMatch) {
    return {
      weightFilter: { mode: "under", target: parseFloat(underMatch[1]) },
      cleanedQuery: q.replace(underMatch[0], " ").trim(),
    };
  }

  // Above / over: "above 20 gram" / "over 15g"
  const aboveMatch = q.match(
    /\b(?:above|over|more than|>=?)\s*(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)?\b/
  );
  if (aboveMatch) {
    return {
      weightFilter: { mode: "above", target: parseFloat(aboveMatch[1]) },
      cleanedQuery: q.replace(aboveMatch[0], " ").trim(),
    };
  }

  // Specific gram query: "3 gram", "3 grams", "3g", "3 gm", "3.4g", "3.4 gms"
  const exactMatch = q.match(
    /(?:^|\s)(?:~|approx\.?|around)?\s*(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)\b/
  );
  if (exactMatch) {
    return {
      weightFilter: { mode: "exact", target: parseFloat(exactMatch[1]) },
      cleanedQuery: q.replace(exactMatch[0], " ").trim(),
    };
  }

  return { weightFilter: null, cleanedQuery: q };
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && !["the", "and", "for", "with", "in", "of"].includes(t));
}

export interface SearchLookup {
  categories: Category[];
  subcategories: Subcategory[];
  productTypes: ProductType[];
}

export function scoreProductMatch(
  product: Product,
  rawQuery: string,
  lookup: SearchLookup
): number {
  const query = rawQuery.trim();
  if (!query) return 1;

  const { weightFilter, cleanedQuery } = extractWeightIntent(query);

  const catName =
    lookup.categories.find((c) => c.id === product.category_id)?.name || "";
  const subName =
    lookup.subcategories.find((s) => s.id === product.subcategory_id)?.name || "";
  const typeName =
    lookup.productTypes.find((t) => t.id === product.product_type_id)?.name || "";

  const productGrams =
    parseGramsFromText(product.weight_grams) ??
    parseGramsFromText(product.description);

  let weightScore = 0;
  if (weightFilter) {
    if (productGrams === null) return 0;

    if (weightFilter.mode === "under") {
      if (productGrams > weightFilter.target + 0.05) return 0;
      weightScore = 80;
    } else if (weightFilter.mode === "above") {
      if (productGrams < weightFilter.target - 0.05) return 0;
      weightScore = 80;
    } else if (weightFilter.mode === "range") {
      if (
        productGrams < (weightFilter.min ?? 0) - 0.05 ||
        productGrams > (weightFilter.max ?? 9999) + 0.05
      ) {
        return 0;
      }
      weightScore = 85;
    } else {
      // Exact / approximate gram match (e.g. "3 gram" matches 3.00g - 3.99g or ±1.0g)
      const diff = Math.abs(productGrams - weightFilter.target);
      const sameWholeGram =
        Math.floor(productGrams) === Math.floor(weightFilter.target) ||
        Math.round(productGrams) === Math.round(weightFilter.target);

      if (diff <= 0.15) {
        weightScore = 120;
      } else if (diff <= 0.6 || sameWholeGram) {
        weightScore = Math.round(95 - diff * 25);
      } else if (diff <= 1.25) {
        weightScore = Math.round(55 - diff * 20);
      } else {
        return 0;
      }
    }
  }

  const remainingTokens = tokenize(cleanedQuery);
  if (remainingTokens.length === 0) {
    return weightScore;
  }

  const fullText = [
    product.name,
    product.design_code,
    catName,
    subName,
    typeName,
    product.gender,
    product.purity || "",
    product.weight_grams || "",
    product.metal_color || "",
    product.description,
  ]
    .join(" ")
    .toLowerCase();

  const fieldWordList = Array.from(
    new Set(tokenize(fullText).flatMap((w) => [w, stemToken(w)]))
  );
  const fieldWordSet = new Set(fieldWordList);

  let textScore = 0;

  // Full phrase bonus
  if (cleanedQuery && fullText.includes(cleanedQuery)) {
    textScore += 60;
  }

  for (const rawTok of remainingTokens) {
    const tok = rawTok;
    const stemmed = stemToken(tok);
    let tokenBest = 0;

    const matchesWordOrLongSubstring = (hay: string): boolean => {
      const lower = hay.toLowerCase();
      if (tok.length <= 4 || stemmed.length <= 4) {
        return tokenize(lower).some((w) => w === tok || stemToken(w) === stemmed);
      }
      return lower.includes(tok) || lower.includes(stemmed);
    };

    // 1. Direct token / substring match across structured fields
    if (matchesWordOrLongSubstring(product.name)) {
      tokenBest = Math.max(tokenBest, 50);
    } else if (
      matchesWordOrLongSubstring(product.design_code) ||
      matchesWordOrLongSubstring(catName) ||
      matchesWordOrLongSubstring(subName) ||
      matchesWordOrLongSubstring(typeName) ||
      matchesWordOrLongSubstring(product.gender) ||
      matchesWordOrLongSubstring(product.purity || "") ||
      matchesWordOrLongSubstring(product.metal_color || "")
    ) {
      tokenBest = Math.max(tokenBest, 42);
    } else if (
      fieldWordSet.has(tok) ||
      fieldWordSet.has(stemmed) ||
      (tok.length >= 5 && stemmed.length >= 5 && (fullText.includes(tok) || fullText.includes(stemmed)))
    ) {
      tokenBest = Math.max(tokenBest, 34);
    }

    // 2. Numeric match without "gram" keyword (e.g. "3.4" or "916" or "22")
    if (tokenBest === 0 && /^\d+(?:\.\d+)?$/.test(tok) && productGrams !== null) {
      const n = parseFloat(tok);
      const diff = Math.abs(productGrams - n);
      if (diff <= 0.6) tokenBest = Math.max(tokenBest, 40);
    }

    // 3. Word-level synonym expansion match (avoids "men" matching "engagement")
    if (tokenBest === 0) {
      const syns = SYNONYM_MAP.get(tok) || SYNONYM_MAP.get(stemmed);
      if (syns) {
        for (const syn of syns) {
          if (
            fieldWordSet.has(syn) ||
            fieldWordSet.has(stemToken(syn)) ||
            (syn.includes(" ") && fullText.includes(syn))
          ) {
            tokenBest = Math.max(tokenBest, 30);
            break;
          }
        }
      }
    }

    // 4. Fuzzy Levenshtein edit-distance match (typos like "dimond", "bangels", "solitare")
    if (tokenBest === 0 && tok.length >= 4) {
      const maxEdits = tok.length >= 6 ? 2 : 1;
      for (const fw of fieldWordList) {
        if (fw.length < 3) continue;
        const dist = levenshtein(stemmed, fw);
        if (dist <= maxEdits) {
          tokenBest = Math.max(tokenBest, dist === 1 ? 22 : 15);
          if (dist === 1) break;
        }
      }
    }

    if (tokenBest === 0) {
      // Every meaningful token must have at least a fuzzy or synonym match
      return 0;
    }

    textScore += tokenBest;
  }

  return weightScore + textScore;
}
