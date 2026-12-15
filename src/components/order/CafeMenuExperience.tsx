import { useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import type { Category } from "@/components/menu/CategoryTabs";
import type { MenuItem } from "@/components/menu/MenuItemCard";
import CafeMenuItemCard from "@/components/order/CafeMenuItemCard";
import type { SelectedVariant } from "@/types/variant";

interface CafeMenuExperienceProps {
  categories: Category[];
  menuItems: MenuItem[];
  onAddToCart: (item: MenuItem, selectedVariants?: SelectedVariant[]) => void;
}

const CafeMenuExperience = ({ categories, menuItems, onAddToCart }: CafeMenuExperienceProps) => {
  const sortedCategories = useMemo(() => [...categories].sort((a, b) => a.order - b.order), [categories]);
  const [selectedCategory, setSelectedCategory] = useState(sortedCategories[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState("menu");

  useEffect(() => {
    if (!sortedCategories.some((category) => category.id === selectedCategory)) {
      setSelectedCategory(sortedCategories[0]?.id ?? "");
    }
  }, [selectedCategory, sortedCategories]);

  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr");
    const matches = menuItems.filter((item) => {
      const matchesCategory = !selectedCategory || item.categoryId === selectedCategory;
      const matchesSearch = !query || `${item.name} ${item.description}`.toLocaleLowerCase("fr").includes(query);
      return matchesCategory && matchesSearch;
    });
    return sort === "menu" ? matches : matches.sort((a, b) => sort === "ascending" ? a.price - b.price : b.price - a.price);
  }, [menuItems, search, selectedCategory, sort]);

  const emptyMessage = menuItems.length === 0
    ? "Le menu sera bientôt disponible."
    : search.trim()
      ? "Aucun plat ne correspond à votre recherche."
      : "Aucun plat disponible dans cette catégorie.";

  return (
    <section data-testid="cafe-menu-experience" className="min-w-0 bg-[var(--client-soft-surface)] px-4 py-5 sm:px-6 lg:p-8">
      <div className="cafe-search-bar flex items-center gap-2">
        <label className="flex min-h-11 flex-1 items-center gap-3 rounded-full bg-[var(--client-surface)] px-4 text-[var(--client-muted)]">
          <Search className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Rechercher un plat</span>
          <input type="search" aria-label="Rechercher un plat" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher..." className="min-w-0 flex-1 bg-transparent text-sm text-[var(--client-text)] outline-none placeholder:text-[var(--client-muted)]" />
        </label>
        <button type="button" aria-expanded={filtersOpen} aria-controls="cafe-sort" onClick={() => setFiltersOpen(value => !value)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--client-accent)] px-5 text-sm font-medium text-[var(--client-on-accent)]"><SlidersHorizontal className="h-4 w-4" /> Trier</button>
      </div>
      <label id="cafe-sort" hidden={!filtersOpen} className="mt-3 block text-sm text-[var(--client-text)]" style={{display: filtersOpen ? undefined : "none"}}>
        Ordre des produits
        <select className="ml-2 rounded-lg bg-[var(--client-surface)] p-2" value={sort} onChange={event => setSort(event.target.value)}>
          <option value="menu">Ordre de la carte</option><option value="ascending">Prix croissant</option><option value="descending">Prix décroissant</option>
        </select>
      </label>

      {sortedCategories.length > 0 && (
        <nav aria-label="Catégories du menu" className="mt-7 flex gap-2 overflow-x-auto pb-1">
          {sortedCategories.map((category) => (
            <button key={category.id} type="button" aria-pressed={selectedCategory === category.id} onClick={() => setSelectedCategory(category.id)} className={`whitespace-nowrap rounded-full border px-5 py-2.5 text-sm font-medium transition-colors ${selectedCategory === category.id ? "border-[var(--client-accent)] bg-[var(--client-accent)] text-[var(--client-on-accent)]" : "border-[var(--client-border)] bg-transparent text-[var(--client-text)]"}`}>{category.name}</button>
          ))}
        </nav>
      )}

      <h1 className="mt-7 text-xl font-semibold text-[var(--client-heading)]">{sortedCategories.find(category => category.id === selectedCategory)?.name ?? "Notre carte"}</h1>
      {visibleItems.length > 0 ? (
        <div className="cafe-display-grid">
          {visibleItems.map((item) => <CafeMenuItemCard key={item.id} item={item} onAddToCart={onAddToCart} />)}
        </div>
      ) : (
        <div className="mt-4 flex min-h-52 items-center justify-center rounded-2xl border border-dashed border-[var(--client-border)] bg-[var(--client-surface)] px-6 text-center text-sm text-[var(--client-muted)]">{emptyMessage}</div>
      )}
    </section>
  );
};

export default CafeMenuExperience;
