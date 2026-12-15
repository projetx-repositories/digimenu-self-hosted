export interface MenuCompositionOption {
  linkId: string;
  variantId: string;
  name: string;
  price: number;
  category: string;
  imageUrl?: string | null;
  isDefaultSelected: boolean;
  displayOrder: number;
}

export interface MenuItemVariantGroup {
  id: string;
  menuItemId: string;
  category: string;
  optionType?: "composition" | "supplement";
  minSelections: number;
  maxSelections: number;
  allowsCustomerSelection: boolean;
  displayOrder: number;
  options: MenuCompositionOption[];
}

export type CompositionValidationCode =
  | "too-few"
  | "too-many"
  | "unknown-option"
  | "negative-supplement";

export interface CompositionValidationError {
  groupId: string | null;
  code: CompositionValidationCode;
}

export interface CompositionValidationResult {
  valid: boolean;
  selectedVariantIds: string[];
  supplementTotal: number;
  total: number;
  errors: CompositionValidationError[];
}
