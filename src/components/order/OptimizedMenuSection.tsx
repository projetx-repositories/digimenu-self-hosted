
import React, { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import MenuItemCard, { MenuItem } from "@/components/menu/MenuItemCard";
import { Category } from "@/components/menu/CategoryTabs";
import CategoryTabs from "@/components/menu/CategoryTabs";
import { SelectedVariant } from "@/types/variant";
import { useIsMobile } from "@/hooks/use-mobile";
import { getCategoriesAndMenuItems } from "@/services/menuService";
import { MenuSkeletonGrid, CategoryTabsSkeleton } from "@/components/ui/menu-skeleton";
import { queryKeys } from "@/lib/queryKeys";
import { useTenant } from "@/contexts/TenantContext";
import type { ClientThemeId } from "@/features/client-theme/catalog";
import ExpressMenuExperience from "@/components/order/ExpressMenuExperience";
import CafeMenuExperience from "@/components/order/CafeMenuExperience";

interface OptimizedMenuSectionProps {
  onAddToCart: (item: MenuItem, selectedVariants?: SelectedVariant[]) => void;
  variant?: ClientThemeId;
}

const OptimizedMenuSection: React.FC<OptimizedMenuSectionProps> = ({ onAddToCart, variant = "classic" }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const isMobile = useIsMobile();
  const { restaurant, expressTheme } = useTenant();
  const isExpress = variant === "express-red";
  const isCafePeach = variant === "cafe-peach";

  // Use the combined query with tenant scoping
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.client.categoriesAndMenuByRestaurant(restaurant?.id ?? "pending"),
    queryFn: () => getCategoriesAndMenuItems(restaurant!.id),
    enabled: Boolean(restaurant?.id),
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  const categories = useMemo(() => data?.categories ?? [], [data?.categories]);
  const menuItems = useMemo(() => data?.menuItems ?? [], [data?.menuItems]);

  useEffect(() => {
    if (categories.length > 0 && !selectedCategory) {
      setSelectedCategory(categories[0].id);
    }
  }, [categories, selectedCategory]);

  const filteredMenuItems = selectedCategory 
    ? menuItems.filter(item => item.categoryId === selectedCategory)
    : menuItems;

  if (error) {
    return (
      <div className="flex-1">
        <div className={`${isMobile ? 'mb-4' : 'mb-6'}`}>
          <h1 className={`${isMobile ? 'text-xl' : 'text-2xl md:text-3xl'} font-heading font-bold text-[var(--client-heading)] ${isMobile ? 'mb-1' : 'mb-2'}`}>
            Notre Menu
          </h1>
          <p className={`text-[var(--client-text)]/75 ${isMobile ? 'text-sm' : 'text-base'}`}>
            Découvrez nos plats authentiques et savoureux
          </p>
        </div>
        <div className="text-center py-8">
          <p className="text-red-600">Erreur lors du chargement du menu. Veuillez actualiser la page.</p>
        </div>
      </div>
    );
  }

  if (isExpress) {
    if (isLoading) {
      return (
        <div className="min-h-[36rem] flex-1 rounded-[var(--client-theme-panel-radius)] border border-[var(--client-theme-border)] bg-[var(--client-theme-soft-surface)] p-4 lg:p-5">
          <CategoryTabsSkeleton />
          <MenuSkeletonGrid />
        </div>
      );
    }

    return (
      <ExpressMenuExperience
        categories={categories}
        menuItems={menuItems}
        onAddToCart={onAddToCart}
        theme={expressTheme}
      />
    );
  }

  if (isCafePeach) {
    if (isLoading) {
      return <div className="min-h-[36rem] flex-1 bg-[var(--client-soft-surface)] p-5"><CategoryTabsSkeleton /><MenuSkeletonGrid /></div>;
    }

    return <CafeMenuExperience categories={categories} menuItems={menuItems} onAddToCart={onAddToCart} />;
  }

  return (
    <div className="flex-1">
      <div className={`${isMobile ? 'mb-4' : 'mb-6'}`}>
        <h1 className={`${isMobile ? 'text-xl' : 'text-2xl md:text-3xl'} font-heading font-bold text-[var(--client-heading)] ${isMobile ? 'mb-1' : 'mb-2'}`}>
          Notre Menu
        </h1>
        <p className={`text-[var(--client-text)]/75 ${isMobile ? 'text-sm' : 'text-base'}`}>
          Découvrez nos plats authentiques et savoureux
        </p>
      </div>

      {/* Show skeleton for categories if still loading */}
      {isLoading || categories.length === 0 ? (
        <CategoryTabsSkeleton />
      ) : (
        <CategoryTabs
          categories={categories}
          selectedCategory={selectedCategory}
          onCategorySelect={setSelectedCategory}
          variant={variant}
        />
      )}

      {/* Show skeleton for menu items if still loading */}
      {isLoading ? (
        <MenuSkeletonGrid />
      ) : (
        <>
          <div className={`grid ${isMobile ? 'grid-cols-2 gap-2.5' : isExpress ? 'grid-cols-1 md:grid-cols-2 gap-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6'} ${isMobile ? 'mt-4' : 'mt-6'}`}>
            {filteredMenuItems.map((item) => (
              <MenuItemCard
                key={item.id}
                item={item}
                onAddToCart={onAddToCart}
                variant={variant}
              />
            ))}
          </div>

          {filteredMenuItems.length === 0 && !isLoading && (
            <div className={`text-center ${isMobile ? 'py-6' : 'py-8'}`}>
              <p className={`text-[var(--client-muted)] ${isMobile ? 'text-sm' : 'text-base'}`}>
                Aucun plat disponible dans cette catégorie.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default OptimizedMenuSection;
