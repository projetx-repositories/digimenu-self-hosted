import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import type { MenuItem } from "@/components/menu/MenuItemCard";
import type { MenuItemVariantGroup } from "@/features/menu-composition/types";
import { getInitialCompositionSelection, validateCompositionSelection } from "@/features/menu-composition/rules";
import { getMenuItemComposition } from "@/services/menuCompositionService";
import type { SelectedVariant } from "@/types/variant";

interface ExpressDishConfiguratorProps {
  item: MenuItem;
  onAddToCart: (item: MenuItem, selectedVariants?: SelectedVariant[]) => void;
}

const money = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const EMPTY_GROUPS: MenuItemVariantGroup[] = [];

function optionClasses(selected: boolean, editable: boolean) {
  return [
    "express-option relative text-[var(--client-text)]",
    selected ? "express-option-selected" : "",
    editable ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-md" : "cursor-default opacity-90",
  ].join(" ");
}

const ExpressDishConfigurator = ({ item, onAddToCart }: ExpressDishConfiguratorProps) => {
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const initializedSelectionKey = useRef("");

  const { data: groups = EMPTY_GROUPS, isLoading, isError, refetch } = useQuery({
    queryKey: ["client", "menu-item-composition", item.id],
    queryFn: () => getMenuItemComposition(item.id),
    staleTime: 2 * 60 * 1000,
  });

  useEffect(() => {
    if (isLoading) return;
    const selectionKey = `${item.id}:${groups
      .flatMap((group) => group.options.filter((option) => option.isDefaultSelected).map((option) => option.variantId))
      .join(",")}`;
    if (initializedSelectionKey.current === selectionKey) return;
    initializedSelectionKey.current = selectionKey;
    setSelectedVariantIds(getInitialCompositionSelection(groups));
    setQuantity(1);
  }, [groups, isLoading, item.id]);

  const validation = useMemo(
    () => validateCompositionSelection(groups, selectedVariantIds, item.price),
    [groups, item.price, selectedVariantIds],
  );

  const selectedVariants = useMemo<SelectedVariant[]>(() => {
    const selected = new Set(validation.selectedVariantIds);
    return groups.flatMap((group) =>
      group.options
        .filter((option) => selected.has(option.variantId))
        .map((option) => ({
          variantId: option.variantId,
          name: option.name,
          price: group.optionType !== "composition" ? Math.max(0, option.price) : 0,
        })),
    );
  }, [groups, validation.selectedVariantIds]);

  const toggleOption = (group: MenuItemVariantGroup, variantId: string) => {
    if (!group.allowsCustomerSelection) return;

    setSelectedVariantIds((current) => {
      const selected = new Set(current);
      const groupIds = new Set(group.options.map((option) => option.variantId));
      const selectedInGroup = group.options.filter((option) => selected.has(option.variantId));

      if (selected.has(variantId)) {
        if (selectedInGroup.length <= group.minSelections) return current;
        selected.delete(variantId);
      } else {
        if (group.maxSelections === 1) {
          groupIds.forEach((id) => selected.delete(id));
        } else if (selectedInGroup.length >= group.maxSelections) {
          return current;
        }
        selected.add(variantId);
      }

      return Array.from(selected);
    });
  };

  const addToCart = () => {
    if (!validation.valid) return;
    for (let index = 0; index < quantity; index += 1) {
      onAddToCart(item, selectedVariants);
    }
  };

  return (
    <div className="flex h-full flex-col" data-testid="express-dish-configurator">
      <div className="mb-5">
        <h2 className="font-heading text-3xl font-bold leading-tight text-[var(--client-theme-ink)] lg:text-4xl">
          {item.name}
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--client-muted)]">{item.description}</p>
      </div>

      {isLoading && <div className="h-28 animate-pulse rounded-2xl bg-[var(--client-theme-soft-surface)]" aria-label="Chargement de la composition" />}

      {isError && <p role="alert">Composition indisponible. <button type="button" className="underline" onClick={() => refetch()}>Réessayer</button></p>}
      {!isLoading && groups.map((group) => (
        <fieldset key={group.id} className="express-group" data-pills={group.maxSelections === 1 && group.options.every(option => !option.imageUrl)}>
            <legend>{group.category}</legend>
            <span className="express-choice-rule">
              {group.allowsCustomerSelection
                ? group.minSelections === group.maxSelections
                  ? `${group.maxSelections} choix`
                  : `${group.minSelections} à ${group.maxSelections} choix`
              : group.optionType === "composition"
                ? "Composition comprise dans le prix"
                : "Supplément sélectionné par le restaurant"}
            </span>
          <div className="express-options">
            {group.options.map((option) => {
              const checked = validation.selectedVariantIds.includes(option.variantId);
              return (
                <label key={option.linkId} className={optionClasses(checked, group.allowsCustomerSelection)}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    aria-label={option.name}
                    checked={checked}
                    disabled={!group.allowsCustomerSelection}
                    onChange={() => toggleOption(group, option.variantId)}
                  />
                  {option.imageUrl ? (
                    <img src={option.imageUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
                  ) : (
                    <span className="express-option-initial" aria-hidden="true">
                      {option.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-medium">{option.name}</span>
                    <span className="express-option-price block text-xs text-[var(--client-theme-accent)]">
                      {group.optionType !== "composition" && option.price > 0
                        ? `+${money.format(option.price)} FCFA`
                        : "Inclus dans le prix"}
                    </span>
                  </span>
                  {checked && (
                    <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--client-theme-ink)] text-[var(--client-theme-on-ink)]">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <div className="mt-auto flex flex-col gap-3 pt-3 sm:flex-row sm:items-center">
        <div className="flex w-fit items-center gap-3 rounded-full bg-[var(--client-theme-soft-surface)] p-1 text-[var(--client-control-text)]">
          <button
            type="button"
            aria-label="Diminuer la quantité"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--client-control-border)] bg-[var(--client-control-surface)] text-[var(--client-control-text)] transition-colors hover:bg-[var(--client-control-hover-surface)] disabled:opacity-40"
            disabled={quantity === 1}
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="min-w-4 text-center text-sm font-semibold text-[var(--client-heading)]">{quantity}</span>
          <button
            type="button"
            aria-label="Augmenter la quantité"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--client-theme-accent)] text-[var(--client-theme-on-accent)] transition hover:brightness-95"
            onClick={() => setQuantity((value) => value + 1)}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          aria-label={`Ajouter ${quantity} au panier`}
          disabled={!validation.valid || isLoading || isError}
          onClick={addToCart}
          className="express-add flex min-h-12 flex-1 items-center justify-between gap-3 rounded-full bg-[var(--client-theme-ink)] px-4 text-sm font-semibold text-[var(--client-theme-on-ink)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>{money.format(validation.total * quantity)} FCFA</span>
          <span className="flex items-center gap-2">Ajouter au panier <ShoppingBag className="h-4 w-4" /></span>
        </button>
      </div>
    </div>
  );
};

export default ExpressDishConfigurator;
