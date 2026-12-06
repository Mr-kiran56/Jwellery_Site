import type { Category, GenderType, ImageOrientation } from "./types";

/**
 * Exact 9 primary jewellery categories required by specification.
 * Do not invent or rename primary categories.
 */
export const PRIMARY_CATEGORY_SPECS: ReadonlyArray<{
  slug: string;
  name: string;
  allowed_genders: GenderType[];
  fixed_gender: GenderType | null;
  description: string;
}> = [
  {
    slug: "mangalsutra-dollar",
    name: "Mangalsutra Dollar",
    allowed_genders: ["Ladies", "Gents", "Both"],
    fixed_gender: null,
    description: "Auspicious gold mangalsutra dollars and traditional lockets.",
  },
  {
    slug: "pendants",
    name: "Pendants",
    allowed_genders: ["Ladies", "Gents", "Both"],
    fixed_gender: null,
    description: "Contemporary and classic gold & stone pendants for every neckline.",
  },
  {
    slug: "side-mopu",
    name: "Side Mopu",
    allowed_genders: ["Ladies"],
    fixed_gender: "Ladies",
    description: "Heritage side mopu motifs crafted exclusively for ladies.",
  },
  {
    slug: "earrings",
    name: "Earrings",
    allowed_genders: ["Ladies"],
    fixed_gender: "Ladies",
    description: "Graceful studs, drops, chandbalis and temple jhumkas for ladies.",
  },
  {
    slug: "necklets",
    name: "Necklets",
    allowed_genders: ["Ladies", "Gents", "Both"],
    fixed_gender: null,
    description: "Refined necklets, chokers and collar designs for effortless grace.",
  },
  {
    slug: "rings",
    name: "Rings",
    allowed_genders: ["Ladies", "Gents", "Both"],
    fixed_gender: null,
    description: "Solitaire, band, floral and traditional rings for ladies and gents.",
  },
  {
    slug: "kada",
    name: "Kada",
    allowed_genders: ["Ladies", "Gents", "Both"],
    fixed_gender: null,
    description: "Bold and intricately carved gold kadas for men and women.",
  },
  {
    slug: "bangles",
    name: "Bangles",
    allowed_genders: ["Ladies"],
    fixed_gender: "Ladies",
    description: "Handcrafted kundan, meenakari, antique and daily-wear bangles.",
  },
  {
    slug: "bracelets",
    name: "Bracelets",
    allowed_genders: ["Ladies", "Gents", "Both"],
    fixed_gender: null,
    description: "Sleek chain bracelets and statement wristwear in fine gold.",
  },
];

export function resolveGenderForCategory(
  category: Category | undefined | null,
  requestedGender: GenderType | undefined
): GenderType {
  if (!category) {
    return requestedGender ?? "Both";
  }
  if (category.fixed_gender) {
    return category.fixed_gender;
  }
  if (requestedGender && category.allowed_genders.includes(requestedGender)) {
    return requestedGender;
  }
  return category.allowed_genders[0] ?? "Both";
}

export function getOrientation(width: number, height: number): ImageOrientation {
  if (!width || !height) return "square";
  const ratio = width / height;
  if (ratio > 1.12) return "landscape";
  if (ratio < 0.88) return "portrait";
  return "square";
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
