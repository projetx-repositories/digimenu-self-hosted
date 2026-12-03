import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { MenuItem } from "@/components/menu/MenuItemCard";
import type { Category } from "@/components/menu/CategoryTabs";
import ExpressDishConfigurator from "@/components/order/ExpressDishConfigurator";
import ExpressRecommendedPairings from "@/components/order/ExpressRecommendedPairings";
import type { SelectedVariant } from "@/types/variant";
import type { ResolvedExpressTheme } from "@/features/client-theme/settings";
import { EXPRESS_THEME_DEFAULTS } from "@/features/client-theme/settings";
import "./express-menu.css";

interface ExpressMenuExperienceProps {
  categories: Category[];
  menuItems: MenuItem[];
  onAddToCart: (item: MenuItem, selectedVariants?: SelectedVariant[]) => void;
  theme?: ResolvedExpressTheme;
}

const ExpressMenuExperience = ({ categories, menuItems, onAddToCart, theme = EXPRESS_THEME_DEFAULTS }: ExpressMenuExperienceProps) => {
  const sortedCategories = useMemo(() => [...categories].sort((a, b) => a.order - b.order), [categories]);
  const firstCategoryId = sortedCategories[0]?.id ?? "";
  const [activeCategoryId, setActiveCategoryId] = useState(firstCategoryId);
  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase("fr");
  const categoryItems = useMemo(
    () => menuItems.filter((item) => query ? item.name.toLocaleLowerCase("fr").includes(query) : item.categoryId === activeCategoryId),
    [activeCategoryId, menuItems, query],
  );
  const [activeItemId, setActiveItemId] = useState(categoryItems[0]?.id ?? "");

  useEffect(() => {
    if (!sortedCategories.some(category => category.id === activeCategoryId)) setActiveCategoryId(firstCategoryId);
  }, [activeCategoryId, firstCategoryId, sortedCategories]);

  useEffect(() => {
    if (!categoryItems.some((item) => item.id === activeItemId)) {
      setActiveItemId(categoryItems[0]?.id ?? "");
    }
  }, [activeItemId, categoryItems]);

  const activeItem = categoryItems.find((item) => item.id === activeItemId) ?? categoryItems[0];

  const selectCategory = (categoryId: string) => {
    setSearch("");
    const firstItem = menuItems.find((item) => item.categoryId === categoryId);
    setActiveCategoryId(categoryId);
    setActiveItemId(firstItem?.id ?? "");
  };

  const selectRecommendedItem = (item: MenuItem) => {
    setSearch("");
    setActiveCategoryId(item.categoryId);
    setActiveItemId(item.id);
  };

  return (
    <section className="express-menu" data-testid="express-menu-experience">
      <div className="express-menu-tools">
        <h1>À la carte</h1>
        <label><Search size={16} aria-hidden="true" /><input type="search" aria-label="Rechercher un plat" placeholder="Rechercher un plat" value={search} onChange={event => setSearch(event.target.value)} /></label>
      </div>

      <nav className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label="Catégories du menu">
        {sortedCategories.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => selectCategory(category.id)}
            aria-pressed={!query && category.id === activeCategoryId}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
              !query && category.id === activeCategoryId
                ? "bg-[var(--client-theme-ink)] text-[var(--client-theme-on-ink)]"
                : "border border-transparent bg-[var(--client-surface)] text-[var(--client-text)] hover:border-[var(--client-theme-border)]"
            }`}
          >
            {category.name}
          </button>
        ))}
      </nav>

      {!activeItem ? (
        <div className="flex min-h-80 items-center justify-center rounded-2xl bg-[var(--client-surface)] text-sm text-[var(--client-muted)]">
          {query ? "Aucun plat ne correspond à votre recherche." : "Aucun plat disponible dans cette catégorie."}
        </div>
      ) : (
        <>
          <div className="express-feature">
            <div className="min-w-0">
              <div className="express-dish-photo">
                {activeItem.image ? (
                  <img src={activeItem.image} alt={activeItem.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-[var(--client-muted)]">Image indisponible</div>
                )}
                {activeItem.is_signature && (
                  <span className="absolute left-3 top-3 rounded-full bg-[var(--client-theme-accent)] px-3 py-1 text-xs font-semibold text-[var(--client-theme-on-accent)]">Signature</span>
                )}
              </div>
              {categoryItems.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {categoryItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-label={`Voir ${item.name}`}
                      title={item.name}
                      aria-pressed={item.id === activeItem.id}
                      onClick={() => setActiveItemId(item.id)}
                      className={`express-dish-choice ${item.id === activeItem.id ? "border-[var(--client-theme-accent)]" : "border-transparent"}`}
                    >
                      {item.image && <img src={item.image} alt="" />}<span>{item.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <ExpressDishConfigurator key={activeItem.id} item={activeItem} onAddToCart={onAddToCart} />
          </div>

          {theme.layout.showRecommendations && (
            <ExpressRecommendedPairings
              item={activeItem}
              menuItems={menuItems}
              limit={theme.layout.recommendationsLimit}
              onAddToCart={onAddToCart}
              onSelectItem={selectRecommendedItem}
            />
          )}
        </>
      )}
    </section>
  );
};

export default ExpressMenuExperience;
