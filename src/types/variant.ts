export interface Variant {
  id: string;
  name: string;
  price: number;
  category: string;
  imageUrl?: string | null;
  createdAt?: string;
}

export interface MenuItemVariant {
  id: string;
  menuItemId: string;
  variantId: string;
  isRequired: boolean;
  isDefaultSelected: boolean;
  displayOrder: number;
  variant?: Variant;
}

export interface SelectedVariant {
  variantId: string;
  name: string;
  price: number;
}

export interface SelectedVariantData {
  id: string;
  name: string;
  price: number;
  category?: string;
}

export interface VariantFormValues {
  id?: string;
  name: string;
  price: number;
  category: string;
}
