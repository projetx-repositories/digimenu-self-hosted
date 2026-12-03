import React, { useState, useEffect, useMemo } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCart } from "@/hooks/useCart";
import { getPublicMenu } from "@/services/menuService";
import { useRestaurantTheme } from "@/hooks/useRestaurantTheme";
import MenuItemCard, { MenuItem } from "@/components/menu/MenuItemCard";
import CategoryTabs, { Category } from "@/components/menu/CategoryTabs";
import OrderSummary from "@/components/order/OrderSummary";
import MobileCartButton from "@/components/order/MobileCartButton";
import MobileCartModal from "@/components/order/MobileCartModal";
import { SelectedVariant } from "@/types/variant";
import {
  UtensilsCrossed,
  MapPin,
  Phone,
  Search,
  ShoppingBag,
  ExternalLink,
  ChevronRight,
  Info,
  Clock,
  Sparkles,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTenant } from "@/contexts/TenantContext";
import { getPublishedRestaurantPageConfig } from "@/services/restaurantPageService";
import PublicPageRenderer from "@/features/restaurant-page/PublicPageRenderer";

export const TenantPublicPage: React.FC = () => {
  const { slug = "" } = useParams<{ slug: string }>();
  const { getTenantLink } = useTenant();
  const [searchParams] = useSearchParams();
  const tableParam = searchParams.get("table") || "";

  const isMobile = useIsMobile();
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);

  const {
    cartItems,
    addToCart,
    updateCartItemQuantity,
    clearCart,
    getTotalItems,
  } = useCart();

  // Charger le menu public du restaurant
  const { data: menuData, isLoading, error } = useQuery({
    queryKey: ["public-menu", slug],
    queryFn: () => getPublicMenu(slug),
    enabled: !!slug,
    staleTime: 2 * 60 * 1000,
  });

  const restaurant = menuData?.restaurant;
  const categories = useMemo<Category[]>(() => menuData?.categories ?? [], [menuData?.categories]);
  const items = useMemo<MenuItem[]>(() => menuData?.items ?? [], [menuData?.items]);

  const { data: publication } = useQuery({
    queryKey: ["public-restaurant-page", restaurant?.id],
    queryFn: () => getPublishedRestaurantPageConfig(restaurant!),
    enabled: Boolean(restaurant),
    staleTime: 5 * 60 * 1000,
  });

  // Thème dynamique
  const { theme, getCardRadiusClass, getButtonRadiusClass } = useRestaurantTheme(restaurant);

  // Sélectionner la première catégorie par défaut
  useEffect(() => {
    if (categories.length > 0 && !selectedCategory) {
      setSelectedCategory(categories[0].id);
    }
  }, [categories, selectedCategory]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Filtrage des articles par catégorie et recherche
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCategory = !selectedCategory || item.categoryId === selectedCategory;
      const matchesSearch = !searchQuery.trim() || 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [items, selectedCategory, searchQuery]);

  const handleAddToCart = (item: MenuItem, selectedVariants?: SelectedVariant[]) => {
    addToCart(item, selectedVariants);
  };

  const handleOrderSuccess = () => {
    clearCart();
    setIsCartOpen(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-full border-4 border-amber-500 border-t-transparent animate-spin mx-auto" />
          <p className="text-gray-700 font-medium">Chargement du menu…</p>
        </div>
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center space-y-4">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto text-red-600">
            <UtensilsCrossed className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Restaurant Introuvable</h1>
          <p className="text-gray-600 text-sm">
            Cet établissement n'existe pas ou son menu n'a pas encore été publié.
          </p>
          <div className="pt-2">
            <Link to="/admin">
              <Button variant="outline">Retour à l'accueil</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PublicPageRenderer
      restaurant={restaurant}
      config={publication?.config}
      renderMenu={() => (
    <div
      className="min-h-screen transition-colors duration-200"
      style={{
        backgroundColor: theme.theme_background_color || "#FBF9F5",
        fontFamily: theme.theme_font_body || "inherit",
        color: theme.theme_text_color || "#2C2416",
      }}
    >
      {/* Table Context Banner si scanné via QR table */}
      {tableParam && (
        <div 
          className="py-2.5 px-4 text-center text-sm font-semibold text-white shadow-sm flex items-center justify-center gap-2"
          style={{ backgroundColor: theme.theme_primary_color || "#D4A574" }}
        >
          <Sparkles className="w-4 h-4" />
          <span>Commande sur place — Table <strong>{tableParam}</strong></span>
        </div>
      )}

      {/* Header Restaurant */}
      <header className="border-b bg-white/80 backdrop-blur-md sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {restaurant.logo_url ? (
              <img
                src={restaurant.logo_url}
                alt={restaurant.name}
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover border shadow-xs"
              />
            ) : (
              <div
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-white font-bold shadow-xs"
                style={{ backgroundColor: theme.theme_primary_color || "#D4A574" }}
              >
                <UtensilsCrossed className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
            )}
            <div>
              <h1
                className="text-lg sm:text-xl font-bold tracking-tight"
                style={{
                  fontFamily: theme.theme_font_heading || "inherit",
                  color: theme.theme_secondary_color || "#8B6F47",
                }}
              >
                {restaurant.name}
              </h1>
              {restaurant.address && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  <span className="truncate max-w-[200px] sm:max-w-xs">{restaurant.address}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link to={getTenantLink("/suivi")}>
              <Button variant="ghost" size="sm" className="text-xs gap-1 hidden sm:flex">
                <Search className="w-3.5 h-3.5" />
                Suivre ma commande
              </Button>
            </Link>
            {!isMobile && (
              <Button
                size="sm"
                className={`gap-1.5 ${getButtonRadiusClass(theme.theme_button_style)}`}
                style={{ backgroundColor: theme.theme_primary_color || "#D4A574" }}
                onClick={() => setIsCartOpen(!isCartOpen)}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Panier ({getTotalItems()})</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Description & Infos Restaurant */}
      {restaurant.description && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-1">
          <div className="p-4 rounded-xl bg-white/70 border border-black/5 shadow-xs flex items-start gap-3">
            <Info className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {restaurant.description}
            </div>
          </div>
        </div>
      )}

      {/* Contenu Principal : Menu + Panier */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Section Menu */}
          <div className="flex-1 space-y-6">
            {/* Barre de recherche */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Rechercher un plat, une boisson..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-11 bg-white shadow-xs rounded-xl border-gray-200"
              />
            </div>

            {/* Onglets Catégories */}
            {categories.length > 0 && (
              <CategoryTabs
                categories={categories}
                selectedCategory={selectedCategory}
                onCategorySelect={setSelectedCategory}
              />
            )}

            {/* Grille des Plats */}
            {filteredItems.length === 0 ? (
              <div className="text-center py-16 bg-white/60 rounded-2xl border border-dashed border-gray-300">
                <UtensilsCrossed className="w-10 h-10 mx-auto text-gray-400 mb-2" />
                <p className="text-gray-600 font-medium">Aucun plat trouvé dans cette catégorie</p>
                <p className="text-xs text-gray-400 mt-1">Essayez un autre mot-clé ou catégorie</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                {filteredItems.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    onAddToCart={handleAddToCart}
                    showAddButton={true}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Desktop Cart Sidebar */}
          {!isMobile && (
            <div className="w-full lg:w-96 flex-shrink-0">
              <div className="sticky top-20">
                <OrderSummary
                  cartItems={cartItems}
                  onUpdateQuantity={updateCartItemQuantity}
                  onClose={() => {}}
                  showCloseButton={false}
                  onOrderSuccess={handleOrderSuccess}
                />
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Mobile Floating Cart Button */}
      {isMobile && getTotalItems() > 0 && (
        <MobileCartButton
          totalItems={getTotalItems()}
          onClick={() => setIsCartOpen(true)}
        />
      )}

      {/* Mobile Cart Modal */}
      {isMobile && (
        <MobileCartModal
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          cartItems={cartItems}
          onUpdateQuantity={updateCartItemQuantity}
          onOrderSuccess={handleOrderSuccess}
        />
      )}
    </div>
      )}
    />
  );
};

export default TenantPublicPage;

