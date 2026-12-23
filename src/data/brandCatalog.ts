import { Brand, Product } from '../types/store';

interface CatalogGroupSpec {
  group: string;
  skuPrefix: string;
  categoryId: string;
  items: Array<{
    productType: string;
    productTypeTa: string;
    brands: string[];
    extraTags?: string[];
  }>;
}

const CATALOG_GROUPS: CatalogGroupSpec[] = [
  {
    group: 'Oil',
    skuPrefix: 'OIL',
    categoryId: 'daily-essentials',
    items: [
      {
        productType: 'Sunflower Oil',
        productTypeTa: 'சூரியகாந்தி எண்ணெய்',
        brands: ['Gold Winner', 'Sunpure', 'Fortune', 'Gemini'],
        extraTags: ['oil', 'cooking oil', 'sunflower', 'எண்ணெய்'],
      },
      {
        productType: 'Groundnut Oil',
        productTypeTa: 'கடலை எண்ணெய்',
        brands: ['Anjali', 'Idhayam', '777', 'Chekku'],
        extraTags: ['oil', 'cooking oil', 'groundnut', 'peanut', 'கடலை எண்ணெய்'],
      },
      {
        productType: 'Coconut Oil',
        productTypeTa: 'தேங்காய் எண்ணெய்',
        brands: ['Parachute', 'KLF', 'VVD', 'Maxcare'],
        extraTags: ['oil', 'coconut', 'தேங்காய் எண்ணெய்'],
      },
      {
        productType: 'Refined Oil',
        productTypeTa: 'சுத்திகரிக்கப்பட்ட எண்ணெய்',
        brands: ['Fortune', 'Saffola', 'Sundrop'],
        extraTags: ['oil', 'cooking oil', 'refined', 'எண்ணெய்'],
      },
      {
        productType: 'Gingelly Oil',
        productTypeTa: 'நல்லெண்ணெய்',
        brands: ['Idhayam', 'Anjali', 'VVV'],
        extraTags: ['oil', 'cooking oil', 'gingelly', 'sesame', 'நல்லெண்ணெய்'],
      },
    ],
  },
  {
    group: 'Dairy',
    skuPrefix: 'DRY',
    categoryId: 'dairy-bakery',
    items: [
      {
        productType: 'Milk',
        productTypeTa: 'பால்',
        brands: ['Aavin', 'Hatsun', 'Heritage', 'Nandini'],
        extraTags: ['dairy', 'milk', 'பால்'],
      },
      {
        productType: 'Curd',
        productTypeTa: 'தயிர்',
        brands: ['Aavin', 'Hatsun', 'Milky Mist'],
        extraTags: ['dairy', 'curd', 'yogurt', 'தயிர்'],
      },
      {
        productType: 'Butter',
        productTypeTa: 'வெண்ணெய்',
        brands: ['Amul', 'Aavin', 'Britannia'],
        extraTags: ['dairy', 'butter', 'வெண்ணெய்'],
      },
      {
        productType: 'Ghee',
        productTypeTa: 'நெய்',
        brands: ['Aavin', 'GRB', 'Amul', 'Nandini'],
        extraTags: ['dairy', 'ghee', 'நெய்'],
      },
      {
        productType: 'Cheese',
        productTypeTa: 'சீஸ்',
        brands: ['Amul', 'Britannia', 'Milky Mist'],
        extraTags: ['dairy', 'cheese', 'சீஸ்'],
      },
      {
        productType: 'Paneer',
        productTypeTa: 'பனீர்',
        brands: ['Milky Mist', 'Amul', 'Hatsun'],
        extraTags: ['dairy', 'paneer', 'பனீர்'],
      },
      {
        productType: 'Milk Powder',
        productTypeTa: 'பால் பவுடர்',
        brands: ['Nestlé', 'Amul', 'Aavin'],
        extraTags: ['dairy', 'milk powder', 'பால் பவுடர்'],
      },
      {
        productType: 'Ice Cream',
        productTypeTa: 'ஐஸ்கிரீம்',
        brands: ['Arun', 'Amul', "Kwality Wall's"],
        extraTags: ['dairy', 'ice cream', 'frozen', 'dessert', 'ஐஸ்கிரீம்'],
      },
    ],
  },
  {
    group: 'Biscuits',
    skuPrefix: 'BSC',
    categoryId: 'dairy-bakery',
    items: [
      {
        productType: 'Good Day',
        productTypeTa: 'குட் டே பிஸ்கட்',
        brands: ['Britannia'],
        extraTags: ['biscuit', 'cookies', 'snack', 'பிஸ்கட்'],
      },
      {
        productType: 'Marie Gold',
        productTypeTa: 'மேரி கோல்ட் பிஸ்கட்',
        brands: ['Britannia'],
        extraTags: ['biscuit', 'marie', 'tea time', 'பிஸ்கட்'],
      },
      {
        productType: '50-50',
        productTypeTa: '50-50 பிஸ்கட்',
        brands: ['Britannia'],
        extraTags: ['biscuit', 'cracker', 'snack', 'பிஸ்கட்'],
      },
      {
        productType: 'Milk Bikis',
        productTypeTa: 'மில்க் பிக்கிஸ் பிஸ்கட்',
        brands: ['Britannia'],
        extraTags: ['biscuit', 'milk biscuit', 'snack', 'பிஸ்கட்'],
      },
      {
        productType: 'Bourbon',
        productTypeTa: 'போர்பன் பிஸ்கட்',
        brands: ['Britannia', 'Sunfeast'],
        extraTags: ['biscuit', 'chocolate', 'cream biscuit', 'பிஸ்கட்'],
      },
      {
        productType: 'Dark Fantasy',
        productTypeTa: 'டார்க் ஃபேண்டஸி பிஸ்கட்',
        brands: ['Sunfeast'],
        extraTags: ['biscuit', 'chocolate', 'cookies', 'பிஸ்கட்'],
      },
      {
        productType: 'Marie Light',
        productTypeTa: 'மேரி லைட் பிஸ்கட்',
        brands: ['Sunfeast'],
        extraTags: ['biscuit', 'marie', 'tea time', 'பிஸ்கட்'],
      },
      {
        productType: 'Glucose Biscuits',
        productTypeTa: 'குளூகோஸ் பிஸ்கட்',
        brands: ['Parle-G'],
        extraTags: ['biscuit', 'glucose', 'parle', 'பிஸ்கட்'],
      },
      {
        productType: 'Hide & Seek',
        productTypeTa: 'ஹைட் & சீக் பிஸ்கட்',
        brands: ['Parle'],
        extraTags: ['biscuit', 'chocolate', 'cookies', 'பிஸ்கட்'],
      },
      {
        productType: 'Monaco',
        productTypeTa: 'மொனாக்கோ பிஸ்கட்',
        brands: ['Parle'],
        extraTags: ['biscuit', 'salted', 'cracker', 'பிஸ்கட்'],
      },
      {
        productType: 'KrackJack',
        productTypeTa: 'கிராக்ஜாக் பிஸ்கட்',
        brands: ['Parle'],
        extraTags: ['biscuit', 'cracker', 'snack', 'பிஸ்கட்'],
      },
      {
        productType: 'Oreo',
        productTypeTa: 'ஓரியோ பிஸ்கட்',
        brands: ['Mondelez'],
        extraTags: ['biscuit', 'chocolate', 'cream biscuit', 'oreo', 'பிஸ்கட்'],
      },
      {
        productType: 'Jim Jam',
        productTypeTa: 'ஜிம் ஜாம் பிஸ்கட்',
        brands: ['Sunfeast'],
        extraTags: ['biscuit', 'cream biscuit', 'jam', 'பிஸ்கட்'],
      },
      {
        productType: 'Treat',
        productTypeTa: 'ட்ரீட் பிஸ்கட்',
        brands: ['Britannia'],
        extraTags: ['biscuit', 'cream biscuit', 'snack', 'பிஸ்கட்'],
      },
      {
        productType: 'NutriChoice',
        productTypeTa: 'நியூட்ரிசாய்ஸ் பிஸ்கட்',
        brands: ['Britannia'],
        extraTags: ['biscuit', 'digestive', 'snack', 'பிஸ்கட்'],
      },
    ],
  },
  {
    group: 'Washing & Cleaning',
    skuPrefix: 'CLN',
    categoryId: 'daily-essentials',
    items: [
      {
        productType: 'Washing Powder',
        productTypeTa: 'சலவை பவுடர்',
        brands: ['Surf Excel', 'Tide', 'Rin', 'Wheel'],
        extraTags: ['detergent', 'laundry', 'washing', 'cleaning', 'சலவை'],
      },
      {
        productType: 'Washing Soap',
        productTypeTa: 'சலவை சோப்பு',
        brands: ['Rin', 'Surf Excel', 'Fena'],
        extraTags: ['soap', 'detergent', 'laundry', 'washing', 'சலவை சோப்பு'],
      },
      {
        productType: 'Liquid Detergent',
        productTypeTa: 'திரவ டிடர்ஜென்ட்',
        brands: ['Surf Excel', 'Ariel', 'Tide'],
        extraTags: ['detergent', 'liquid', 'laundry', 'washing', 'cleaning'],
      },
      {
        productType: 'Dishwash Bar',
        productTypeTa: 'பாத்திரம் கழுவும் பார்',
        brands: ['Vim', 'Exo', 'Pril'],
        extraTags: ['dishwash', 'kitchen', 'cleaning', 'bar'],
      },
      {
        productType: 'Dishwash Liquid',
        productTypeTa: 'பாத்திரம் கழுவும் திரவம்',
        brands: ['Vim', 'Pril', 'Exo'],
        extraTags: ['dishwash', 'kitchen', 'cleaning', 'liquid'],
      },
      {
        productType: 'Floor Cleaner',
        productTypeTa: 'தரை சுத்தம் செய்யும் திரவம்',
        brands: ['Lizol', 'Domex', 'Nimyle'],
        extraTags: ['floor', 'cleaner', 'disinfectant', 'household', 'cleaning'],
      },
      {
        productType: 'Toilet Cleaner',
        productTypeTa: 'கழிவறை சுத்தம் செய்யும் திரவம்',
        brands: ['Harpic', 'Domex'],
        extraTags: ['toilet', 'cleaner', 'bathroom', 'cleaning'],
      },
      {
        productType: 'Bathroom Cleaner',
        productTypeTa: 'குளியலறை சுத்தம் செய்யும் திரவம்',
        brands: ['Harpic', 'Cif'],
        extraTags: ['bathroom', 'cleaner', 'surface', 'cleaning'],
      },
      {
        productType: 'Fabric Conditioner',
        productTypeTa: 'துணி மென்மையாக்கி',
        brands: ['Comfort', 'Softouch'],
        extraTags: ['fabric', 'conditioner', 'softener', 'laundry'],
      },
      {
        productType: 'Stain Remover',
        productTypeTa: 'கறை நீக்கி',
        brands: ['Vanish', 'Surf Excel'],
        extraTags: ['stain', 'remover', 'laundry', 'cleaning'],
      },
    ],
  },
];

function slugifyId(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const brandSpecialties = new Map<string, { name: string; types: Set<string> }>();
const builtProducts: Product[] = [];
const seenProductIds = new Set<string>();
const counters: Record<string, number> = {};

let totalProductTypes = 0;

for (const grp of CATALOG_GROUPS) {
  for (const item of grp.items) {
    totalProductTypes += 1;
    for (const brand of item.brands) {
      const brandSlug = slugifyId(brand);
      const typeSlug = slugifyId(item.productType);
      const id = `asm-${brandSlug}-${typeSlug}`.slice(0, 100);
      if (seenProductIds.has(id)) continue;
      seenProductIds.add(id);

      const seq = (counters[grp.skuPrefix] ?? 0) + 1;
      counters[grp.skuPrefix] = seq;
      const sku = `ASM-${grp.skuPrefix}-${String(seq).padStart(3, '0')}`;

      const entry = brandSpecialties.get(brandSlug) ?? { name: brand, types: new Set<string>() };
      entry.types.add(item.productType);
      brandSpecialties.set(brandSlug, entry);

      // Unpublished pending entries intentionally leave price, MRP, stock,
      // origin, description, rating, and imageUrl unpopulated so no values are invented.
      builtProducts.push({
        id,
        sku,
        slug: id,
        name: `${brand} ${item.productType}`,
        nameTa: `${brand} ${item.productTypeTa}`,
        description: '',
        descriptionTa: '',
        categoryId: grp.categoryId,
        brand,
        price: 0,
        mrp: 0,
        gstRate: 0,
        stock: 0,
        unit: 'Pending',
        origin: '',
        imageUrl: '',
        rating: 0,
        featured: false,
        bestseller: false,
        specialOffer: false,
        published: false,
        tags: [
          item.productType.toLowerCase(),
          brand.toLowerCase(),
          grp.group.toLowerCase(),
          ...(item.extraTags ?? []),
        ],
      });
    }
  }
}

export const PENDING_BRAND_PRODUCTS: Product[] = builtProducts;

export const CATALOG_BRANDS: Brand[] = Array.from(brandSpecialties.entries())
  .map(([slug, info]) => ({
    id: slug,
    name: info.name,
    origin: '',
    specialty: Array.from(info.types).join(', ').slice(0, 140),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

export const CATALOG_EXPANSION_STATS = {
  productTypesCount: totalProductTypes,
  combinationsCount: builtProducts.length,
  uniqueBrandsCount: CATALOG_BRANDS.length,
};
