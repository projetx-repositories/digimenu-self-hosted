import type {
  CompositionValidationError,
  CompositionValidationResult,
  MenuItemVariantGroup,
} from "@/features/menu-composition/types";

export function getInitialCompositionSelection(groups: MenuItemVariantGroup[]): string[] {
  return groups.flatMap((group) =>
    group.options.filter((option) => option.isDefaultSelected).map((option) => option.variantId),
  );
}

export function validateCompositionSelection(
  groups: MenuItemVariantGroup[],
  requestedVariantIds: string[],
  basePrice: number,
): CompositionValidationResult {
  const requested = new Set(requestedVariantIds);
  const knownOptions = new Map(
    groups.flatMap((group) => group.options.map((option) => [option.variantId, option] as const)),
  );
  const selectedVariantIds: string[] = [];
  const errors: CompositionValidationError[] = [];

  if (requestedVariantIds.some((variantId) => !knownOptions.has(variantId))) {
    errors.push({ groupId: null, code: "unknown-option" });
  }

  for (const group of groups) {
    const selected = group.allowsCustomerSelection
      ? group.options.filter((option) => requested.has(option.variantId))
      : group.options.filter((option) => option.isDefaultSelected);

    selectedVariantIds.push(...selected.map((option) => option.variantId));

    if (selected.length < group.minSelections) {
      errors.push({ groupId: group.id, code: "too-few" });
    }
    if (selected.length > group.maxSelections) {
      errors.push({ groupId: group.id, code: "too-many" });
    }
    if (selected.some((option) => option.price < 0)) {
      errors.push({ groupId: group.id, code: "negative-supplement" });
    }
  }

  const appliedSelection = new Set(selectedVariantIds);
  const supplementTotal = groups.reduce((total, group) => {
    if (group.optionType === "composition") return total;
    return total + group.options.reduce((groupTotal, option) => {
      return appliedSelection.has(option.variantId)
        ? groupTotal + Math.max(0, option.price)
        : groupTotal;
    }, 0);
  }, 0);
  const safeBasePrice = Math.max(0, basePrice);

  return {
    valid: errors.length === 0,
    selectedVariantIds,
    supplementTotal,
    total: safeBasePrice + supplementTotal,
    errors,
  };
}
