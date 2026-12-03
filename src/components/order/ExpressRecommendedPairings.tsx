import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { MenuItem } from "@/components/menu/MenuItemCard";
import { getRecommendations } from "@/services/menuRecommendationService";
import type { SelectedVariant } from "@/types/variant";

interface ExpressRecommendedPairingsProps {
  item: MenuItem;
  menuItems: MenuItem[];
  limit?: 2 | 3 | 4;
  onAddToCart: (item: MenuItem, selectedVariants?: SelectedVariant[]) => void;
  onSelectItem: (item: MenuItem) => void;
}

const money = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

const ExpressRecommendedPairings = ({ item, menuItems, limit = 3, onAddToCart, onSelectItem }: ExpressRecommendedPairingsProps) => {
  const { data: recommendations = [] } = useQuery({
    queryKey: ["client", "menu-item-recommendations", item.id],
    queryFn: () => getRecommendations(item.id),
    staleTime: 2 * 60 * 1000,
  });

  const resolved = recommendations.flatMap(recommendation => {
    const available = menuItems.find(candidate => candidate.id === recommendation.item.id);
    return available ? [available] : [];
  }).slice(0, limit);

  if (resolved.length === 0) return null;

  return (
    <section className="mt-6" aria-labelledby="pairings-title">
      <h3 id="pairings-title" className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--client-muted)]">
        Meilleurs accompagnements
      </h3>
      <div className="express-pairings">
        {resolved.map((recommended) => (
          <article key={recommended.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-dashed border-[var(--client-theme-border)] bg-[var(--client-surface)] p-3 text-[var(--client-text)]">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-[var(--client-theme-soft-surface)]">
              {recommended.image && <img src={recommended.image} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="break-words text-sm font-semibold leading-tight">{recommended.name}</h4>
              <p className="text-xs text-[var(--client-theme-accent)]">{money.format(recommended.price)} FCFA</p>
            </div>
            <button
              type="button"
              aria-label={recommended.hasVariants ? `Personnaliser ${recommended.name}` : `Ajouter ${recommended.name}`}
              onClick={() => recommended.hasVariants ? onSelectItem(recommended) : onAddToCart(recommended, [])}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--client-theme-ink)] text-[var(--client-theme-on-ink)] transition hover:brightness-95"
            >
              <Plus className="h-4 w-4" />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
};

export default ExpressRecommendedPairings;
