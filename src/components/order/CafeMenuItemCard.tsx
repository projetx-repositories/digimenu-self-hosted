import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getMenuItemComposition } from "@/services/menuCompositionService";
import { getInitialCompositionSelection, validateCompositionSelection } from "@/features/menu-composition/rules";
import type { MenuItem } from "@/components/menu/MenuItemCard";
import VariantSelectionModal from "@/components/menu/VariantSelectionModal";
import type { SelectedVariant } from "@/types/variant";

interface CafeMenuItemCardProps {
  item: MenuItem;
  onAddToCart: (item: MenuItem, selectedVariants?: SelectedVariant[]) => void;
}

function CafeOptions({ item, quantity, onAdd, onLegacy }: { item: MenuItem; quantity: number; onAdd: (variants: SelectedVariant[]) => void; onLegacy: () => void }) {
  const { data: groups, isError, refetch } = useQuery({
    queryKey: ["client", "menu-item-composition", item.id],
    queryFn: () => getMenuItemComposition(item.id),
    staleTime: 120000,
  });
  const [selection, setSelection] = useState<string[]>();
  if (isError) return <button type="button" onClick={() => refetch()}>Recharger les options</button>;
  if (!groups) return <span role="status">Chargement des options…</span>;
  if (!groups.length) return <button type="button" className="cafe-add" onClick={onLegacy}>Choisir les variantes</button>;
  const selected = selection ?? getInitialCompositionSelection(groups);
  const result = validateCompositionSelection(groups, selected, item.price);
  const variants = groups.flatMap(group => group.options.filter(option => result.selectedVariantIds.includes(option.variantId))
    .map(({ variantId, name, price }) => ({
      variantId,
      name,
      price: group.optionType !== "composition" ? Math.max(0, price) : 0,
    })));
  return <div className="cafe-options">
    {groups.map(group => <fieldset key={group.id}>
      <legend>{group.category}</legend>
      {group.allowsCustomerSelection && group.minSelections > 0 && <small className="block text-[var(--client-muted)]">{group.minSelections === 1 && group.maxSelections === 1 ? "Un choix requis" : `Au moins ${group.minSelections} choix`}</small>}
      {group.options.map(option => {
        const active = result.selectedVariantIds.includes(option.variantId);
        const others = selected.filter(id => !group.options.some(o => o.variantId === id));
        const full = selected.length - others.length >= group.maxSelections;
        return <button key={option.variantId} type="button" aria-pressed={active}
          disabled={!group.allowsCustomerSelection || (!active && full && group.maxSelections !== 1)}
          onClick={() => setSelection(active ? selected.filter(id => id !== option.variantId) :
            [...(group.maxSelections === 1 ? others : selected), option.variantId])}>
          {option.name}{group.optionType !== "composition" && option.price > 0
            ? ` +${option.price.toLocaleString("fr-FR")} FCFA`
            : " · inclus"}
        </button>;
      })}
    </fieldset>)}
    <button type="button" className="cafe-add" disabled={!result.valid} onClick={() => onAdd(variants)}>Ajouter · {(quantity * result.total).toLocaleString("fr-FR")} FCFA</button>
  </div>;
}

const CafeMenuItemCard = ({ item, onAddToCart }: CafeMenuItemCardProps) => {
  const [quantity, setQuantity] = useState(1);
  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const addQuantity = (variants: SelectedVariant[] = []) => {
    for (let index = 0; index < quantity; index += 1) onAddToCart(item, variants);
  };

  const handleAdd = () => {
    if (item.hasVariants) setOptionsOpen(value => !value);
    else addQuantity();
  };

  return (
    <>
      <article data-testid="cafe-menu-card" className="cafe-product">
        <div className="cafe-product-photo">
          {item.image ? (
            <img src={item.image} alt="" loading="lazy" className="h-full w-full object-contain" />
          ) : (
            <span className="text-2xl font-semibold text-[var(--client-heading)]">{item.name.slice(0, 1).toUpperCase()}</span>
          )}
        </div>
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h3 className="break-words text-base font-semibold text-[var(--client-heading)]">{item.name}</h3>
            <span className="text-sm font-semibold tabular-nums text-[var(--client-heading)]">{item.price.toLocaleString("fr-FR")} FCFA</span>
          </div>
          <p className="mt-2 line-clamp-2 text-xs leading-5 text-[var(--client-muted)]">{item.description}</p>
        </div>
          <div className="cafe-product-actions">
            <button type="button" aria-label={`Diminuer ${item.name}`} onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--client-control-border)] bg-[var(--client-control-surface)] text-[var(--client-control-text)]"><Minus className="h-3.5 w-3.5" /></button>
            <span className="min-w-4 text-center text-sm font-medium">{quantity}</span>
            <button type="button" aria-label={`Augmenter ${item.name}`} onClick={() => setQuantity((value) => value + 1)} className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--client-control-border)] bg-[var(--client-control-surface)] text-[var(--client-control-text)]"><Plus className="h-3.5 w-3.5" /></button>
            <button type="button" aria-expanded={item.hasVariants ? optionsOpen : undefined} aria-label={item.hasVariants ? `Options de ${item.name}` : `Ajouter ${quantity} ${item.name}`} onClick={handleAdd} className="cafe-add">{item.hasVariants ? "Options" : "Ajouter"}</button>
          </div>
        {optionsOpen && <CafeOptions item={item} quantity={quantity} onLegacy={() => setIsVariantModalOpen(true)} onAdd={variants => { addQuantity(variants); setOptionsOpen(false); }}/>}
      </article>

      <VariantSelectionModal
        isOpen={isVariantModalOpen}
        onClose={() => setIsVariantModalOpen(false)}
        menuItem={item}
        onAddToCart={(_, variants) => {
          addQuantity(variants);
          setIsVariantModalOpen(false);
        }}
      />
    </>
  );
};

export default CafeMenuItemCard;
