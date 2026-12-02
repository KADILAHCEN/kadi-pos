import groceryOliveOilImg from '../assets/images/grocery_olive_oil_1794130799863.jpg';
import groceryMoroccanTeaImg from '../assets/images/grocery_moroccan_tea_1794130814562.jpg';
import groceryCouscousGrainsImg from '../assets/images/grocery_couscous_grains_1794130827700.jpg';
import groceryDairyCheeseImg from '../assets/images/grocery_dairy_cheese_1794130841045.jpg';
import groceryCannedSardinesImg from '../assets/images/grocery_canned_sardines_1794130855776.jpg';

export const BUNDLED_GROCERY_IMAGES = {
  oliveOil: groceryOliveOilImg,
  moroccanTea: groceryMoroccanTeaImg,
  couscousGrains: groceryCouscousGrainsImg,
  dairyCheese: groceryDairyCheeseImg,
  cannedSardines: groceryCannedSardinesImg
} as const;

export interface PresetGroceryImageOption {
  id: string;
  labelAr: string;
  labelFr: string;
  url: string;
  legacyPath: string;
}

export const PRESET_GROCERY_IMAGES: PresetGroceryImageOption[] = [
  {
    id: 'olive-oil',
    labelAr: 'زيت زيتون',
    labelFr: 'Huile Olive',
    url: groceryOliveOilImg,
    legacyPath: '/src/assets/images/grocery_olive_oil_1794130799863.jpg'
  },
  {
    id: 'moroccan-tea',
    labelAr: 'شاي وأتاي',
    labelFr: 'Thé Vert',
    url: groceryMoroccanTeaImg,
    legacyPath: '/src/assets/images/grocery_moroccan_tea_1794130814562.jpg'
  },
  {
    id: 'couscous-grains',
    labelAr: 'كسكس وحبوب',
    labelFr: 'Couscous',
    url: groceryCouscousGrainsImg,
    legacyPath: '/src/assets/images/grocery_couscous_grains_1794130827700.jpg'
  },
  {
    id: 'dairy-cheese',
    labelAr: 'ألبان وأجبان',
    labelFr: 'Lait & Fromage',
    url: groceryDairyCheeseImg,
    legacyPath: '/src/assets/images/grocery_dairy_cheese_1794130841045.jpg'
  },
  {
    id: 'canned-sardines',
    labelAr: 'معلبات وتوابل',
    labelFr: 'Conserves',
    url: groceryCannedSardinesImg,
    legacyPath: '/src/assets/images/grocery_canned_sardines_1794130855776.jpg'
  }
];

const LEGACY_ASSET_PATH_MAP: Record<string, string> = {
  '/src/assets/images/grocery_olive_oil_1794130799863.jpg': groceryOliveOilImg,
  'src/assets/images/grocery_olive_oil_1794130799863.jpg': groceryOliveOilImg,
  'grocery_olive_oil_1794130799863.jpg': groceryOliveOilImg,
  '/src/assets/images/grocery_moroccan_tea_1794130814562.jpg': groceryMoroccanTeaImg,
  'src/assets/images/grocery_moroccan_tea_1794130814562.jpg': groceryMoroccanTeaImg,
  'grocery_moroccan_tea_1794130814562.jpg': groceryMoroccanTeaImg,
  '/src/assets/images/grocery_couscous_grains_1794130827700.jpg': groceryCouscousGrainsImg,
  'src/assets/images/grocery_couscous_grains_1794130827700.jpg': groceryCouscousGrainsImg,
  'grocery_couscous_grains_1794130827700.jpg': groceryCouscousGrainsImg,
  '/src/assets/images/grocery_dairy_cheese_1794130841045.jpg': groceryDairyCheeseImg,
  'src/assets/images/grocery_dairy_cheese_1794130841045.jpg': groceryDairyCheeseImg,
  'grocery_dairy_cheese_1794130841045.jpg': groceryDairyCheeseImg,
  '/src/assets/images/grocery_canned_sardines_1794130855776.jpg': groceryCannedSardinesImg,
  'src/assets/images/grocery_canned_sardines_1794130855776.jpg': groceryCannedSardinesImg,
  'grocery_canned_sardines_1794130855776.jpg': groceryCannedSardinesImg
};

/**
 * Resolves any persisted legacy `/src/assets/images/...` path to the Vite-bundled asset URL,
 * and safely validates/trims data URLs and HTTP(S) image URLs.
 */
export function resolveProductImageUrl(src?: string | null): string {
  if (typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (!trimmed) return '';

  const exactLegacy = LEGACY_ASSET_PATH_MAP[trimmed];
  if (exactLegacy) return exactLegacy;

  // Match if query params or leading origin were appended to a legacy src/assets path
  for (const [legacyKey, bundledUrl] of Object.entries(LEGACY_ASSET_PATH_MAP)) {
    if (legacyKey.endsWith('.jpg') && trimmed.includes(legacyKey)) {
      return bundledUrl;
    }
  }

  return trimmed;
}

export function normalizeProductImageSrc(src?: string | null): string | undefined {
  const resolved = resolveProductImageUrl(src);
  return resolved ? resolved : undefined;
}

export function isValidProductImageSrc(src?: string | null): boolean {
  const resolved = resolveProductImageUrl(src);
  if (!resolved) return false;
  return (
    resolved.startsWith('data:image/') ||
    resolved.startsWith('https://') ||
    resolved.startsWith('http://') ||
    resolved.startsWith('blob:') ||
    resolved.startsWith('/') ||
    resolved.startsWith('assets/')
  );
}

export function getProductImageFingerprint(src?: string | null): string {
  const resolved = resolveProductImageUrl(src);
  if (!resolved) return '';
  if (resolved.length <= 80) return resolved;
  return `${resolved.length}:${resolved.slice(0, 32)}:${resolved.slice(-16)}`;
}
