
import React, { useState } from "react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShoppingCart } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { SelectedVariant } from "@/types/variant";
import VariantSelectionModal from "./VariantSelectionModal";
import type { ClientThemeId } from "@/features/client-theme/catalog";

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  categoryId: string;
  hasVariants?: boolean;
  restaurant_id?: string;
  is_signature?: boolean;
  is_available?: boolean;
}

interface MenuItemCardProps {
  item: MenuItem;
  onAddToCart?: (item: MenuItem, selectedVariants?: SelectedVariant[]) => void;
  showAddButton?: boolean;
  variant?: ClientThemeId;
}

const MenuItemCard: React.FC<MenuItemCardProps> = ({ 
  item, 
  onAddToCart,
  showAddButton = true,
  variant = "classic",
}) => {
  const isMobile = useIsMobile();
  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const handleAddToCart = () => {
    if (item.hasVariants) {
      setIsVariantModalOpen(true);
    } else {
      onAddToCart?.(item, []);
    }
  };

  const handleAddToCartWithVariants = (menuItem: MenuItem, selectedVariants: SelectedVariant[]) => {
    onAddToCart?.(menuItem, selectedVariants);
    setIsVariantModalOpen(false);
  };

  const handleImageLoad = () => {
    setImageLoaded(true);
  };

  const handleImageError = () => {
    setImageError(true);
    setImageLoaded(true);
  };

  return (
    <>
      <Card
        data-testid="menu-item-card"
        className="group h-full overflow-hidden rounded-[var(--client-card-radius)] border-[var(--client-border)] bg-[var(--client-surface)] text-[var(--client-text)] shadow-[0_1px_2px_rgb(15_23_42_/_0.06)] transition-[border-color,box-shadow] duration-150 hover:shadow-md"
      >
        <div className={`${isMobile ? 'aspect-[4/3]' : 'aspect-video'} relative w-full overflow-hidden bg-[var(--client-soft-surface)]`}>
          {!imageLoaded && !imageError && (
            <div className="absolute inset-0 animate-pulse bg-[var(--client-soft-surface)]" />
          )}
          
          {!imageError && item.image && (
            <img
              src={item.image}
              alt={item.name}
              className={`h-full w-full object-cover transition-opacity duration-200 ${
                imageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              loading="lazy"
              onLoad={handleImageLoad}
              onError={handleImageError}
              sizes={isMobile ? "50vw" : "(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"}
            />
          )}
          
          {(imageError || !item.image) && imageLoaded && (
            <div className="flex h-full w-full items-center justify-center bg-[var(--client-soft-surface)]">
              <span className={`font-medium text-[var(--client-heading)] ${isMobile ? 'text-xs' : 'text-sm'}`}>
                Image indisponible
              </span>
            </div>
          )}

          {item.hasVariants && (
            <div className={`absolute ${isMobile ? 'top-1 right-1' : 'top-2 right-2'}`}>
              <div className={`flex items-center rounded bg-[var(--client-accent)] text-[var(--client-on-accent)] ${isMobile ? 'text-xs px-1.5 py-0.5' : 'text-xs px-2 py-1'}`}>
                {isMobile ? '+ Options' : '+ Options'}
              </div>
            </div>
          )}
        </div>
        <CardContent className={`${isMobile ? 'p-2.5' : 'p-5'} border-t-2 border-[var(--client-accent)]`}>
          <h3 className={`${isMobile ? 'text-sm' : 'text-lg'} font-heading font-semibold text-[var(--client-heading)] ${isMobile ? 'mb-1' : 'mb-2'} leading-tight`}>
            {item.name}
          </h3>
          <p className={`${isMobile ? 'text-xs' : 'text-sm'} line-clamp-2 text-[var(--client-text)]/75 ${isMobile ? 'mb-1.5' : 'mb-2'} leading-snug`}>
            {item.description}
          </p>
          <div className={`font-medium text-[var(--client-accent)] ${isMobile ? 'text-sm' : 'text-lg'}`}>
            {item.price.toLocaleString()} FCFA
          </div>
        </CardContent>
        {showAddButton && onAddToCart && (
          <CardFooter className={`${isMobile ? 'p-2.5 pt-0' : 'p-5 pt-0'}`}>
            <Button 
              variant="outline" 
              className={`w-full rounded-[var(--client-button-radius)] border-2 border-[var(--client-accent)] bg-[var(--client-surface)] text-[var(--client-heading)] transition-colors duration-150 hover:border-[var(--client-accent)] hover:bg-[var(--client-accent)] hover:text-[var(--client-on-accent)] ${isMobile ? 'h-9 text-xs' : 'h-11 text-sm'} font-medium active:scale-[0.98]`}
              onClick={handleAddToCart}
            >
              <ShoppingCart className={isMobile ? 'mr-1.5 h-3.5 w-3.5' : 'mr-2 h-4 w-4'} />
              <span className="truncate">
                {item.hasVariants 
                  ? (isMobile ? "Ajouter" : "Ajouter au panier")
                  : (isMobile ? "Ajouter" : "Ajouter au panier")
                }
              </span>
            </Button>
          </CardFooter>
        )}
      </Card>

      <VariantSelectionModal
        isOpen={isVariantModalOpen}
        onClose={() => setIsVariantModalOpen(false)}
        menuItem={item}
        onAddToCart={handleAddToCartWithVariants}
      />
    </>
  );
};

export default MenuItemCard;
