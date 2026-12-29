export type StorefrontUnitType = 'piece' | 'kg' | 'gram' | 'liter' | 'box';

export interface StorefrontVariant {
  id: string;
  name: string;
  price: number;
  stock: number;
}

export interface StorefrontProduct {
  id: string;
  name: string;
  nameEn?: string;
  barcode?: string;
  categoryId: string;
  categoryName?: string;
  categoryNameFr?: string;
  categoryNameEn?: string;
  price: number;
  stock: number;
  unitType: StorefrontUnitType;
  imageBase64?: string;
  imageUrl?: string;
  image_url?: string;
  image?: string;
  imageProduct?: string;
  image_2?: string;
  imageUsage?: string;
  image_3?: string;
  additionalImages?: string[];
  color?: string;
  variants?: StorefrontVariant[];
  published?: boolean;
  soldCount?: number;
  sold_count?: number;
  isBestseller?: boolean;
  is_bestseller?: boolean;
  updatedAt?: number;
  canonicalId?: string;
  syncVersion?: number;
}

export interface StorefrontCategory {
  id: string;
  name: string;
  nameFr?: string;
  nameEn?: string;
  color?: string;
  image?: string;
  image_url?: string;
}

export interface StorefrontCatalog {
  catalogId: string;
  storeName: string;
  storeAddress?: string;
  storePhone?: string;
  whatsappCatalogPhone?: string;
  storeImage?: string;
  cover_image_url?: string;
  logo_url?: string;
  storeDescription?: string;
  currency: string;
  categories: StorefrontCategory[];
  products: StorefrontProduct[];
  sourceDocId: string;
  sourceLastUpdated: number;
  isPublished: boolean;
  ownerUid?: string;
}

export interface CartSelectionItem {
  product: StorefrontProduct;
  quantity: number;
}
