
import React, { useState } from "react";
import { CartItem } from "./OrderItem";
import { MenuItem } from "@/components/menu/MenuItemCard";
import { SelectedVariant } from "@/types/variant";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { X, Plus, Minus, ShoppingBag } from "lucide-react";
import CheckoutModal from "./CheckoutModal";
import OrderModeIndicator from "./OrderModeIndicator";
import { useTableContext } from "@/hooks/useTableContext";
import type { ClientThemeId } from "@/features/client-theme/catalog";

interface OrderSummaryProps {
  cartItems: CartItem[];
  onUpdateQuantity: (item: MenuItem, newQuantity: number, selectedVariants?: SelectedVariant[]) => void;
  onClose: () => void;
  showCloseButton: boolean;
  onOrderSuccess?: () => void;
  variant?: ClientThemeId;
}

const OrderSummary: React.FC<OrderSummaryProps> = ({ 
  cartItems, 
  onUpdateQuantity, 
  onClose, 
  showCloseButton,
  onOrderSuccess,
  variant = 'classic',
}) => {
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const tableContext = useTableContext();
  const isExpress = variant === 'express-red';
  const isCafePeach = variant === 'cafe-peach';

  const calculateItemPrice = (cartItem: CartItem) => {
    let price = cartItem.item.price;
    
    // Add variant prices
    if (cartItem.selectedVariants) {
      price += cartItem.selectedVariants.reduce((total, variant) => total + variant.price, 0);
    }
    
    return price * cartItem.quantity;
  };

  const total = cartItems.reduce((total, cartItem) => total + calculateItemPrice(cartItem), 0);

  const handleOrderSuccess = () => {
    if (onOrderSuccess) {
      onOrderSuccess();
    }
  };

  if (cartItems.length === 0) {
    return (
      <div
        data-testid="order-summary"
        data-variant={variant}
        className="h-fit rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] p-6 text-[var(--client-text)] shadow-sm"
      >
        {showCloseButton && (
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-medium">Panier</h3>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
        {!showCloseButton && (
          <h3 className="text-lg font-medium mb-4">{isExpress ? "Votre commande" : "Panier"}</h3>
        )}
        
        <div className="text-center py-8">
          <ShoppingBag className="h-12 w-12 mx-auto mb-4 text-[var(--client-muted)]" />
          <p className="text-[var(--client-muted)]">Votre panier est vide</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        data-testid="order-summary"
        data-variant={variant}
        className={`h-fit rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] p-5 text-[var(--client-text)] ${isCafePeach || isExpress ? 'lg:flex lg:max-h-[calc(100dvh-5.5rem)] lg:flex-col' : 'shadow-sm'}`}
      >
        {showCloseButton && (
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-medium">Panier ({cartItems.length})</h3>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
        {!showCloseButton && (
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-[var(--client-heading)]">{isExpress ? 'Votre commande' : 'Panier'}</h3>
            <span className="text-xs text-[var(--client-text)]/70">{cartItems.reduce((count, entry) => count + entry.quantity, 0)} article(s)</span>
          </div>
        )}

        {/* Affichage du mode de commande */}
        {tableContext.isTableOrder && (
          <div className="mb-4">
            <OrderModeIndicator
              deliveryMethod="dine_in"
              tableNumber={tableContext.tableNumber}
              tableName={tableContext.tableName}
            />
          </div>
        )}
        
        <div data-testid="order-summary-items" className={`min-h-0 overflow-y-auto ${isCafePeach ? 'max-h-[calc(100vh-19rem)] space-y-3 pr-1' : isExpress ? 'max-h-96 space-y-3 pr-1' : 'max-h-96 space-y-4'}`}>
          {cartItems.map((cartItem, index) => (
            <div key={`${cartItem.item.id}-${index}`} className={`${isExpress ? 'rounded-[var(--client-card-radius)] border border-dashed border-[var(--client-border)] p-3' : 'border-b border-[var(--client-border)] pb-4 last:border-b-0'}`}>
              <div className="flex justify-between items-start mb-2">
                {(isExpress || isCafePeach) && (
                  <div className={`mr-3 h-14 w-14 shrink-0 overflow-hidden bg-[var(--client-soft-surface)] ${isCafePeach ? 'rounded-xl' : 'rounded-full'}`}>
                    {cartItem.item.image && <img src={cartItem.item.image} alt="" className="h-full w-full object-cover" />}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h4 className="font-medium text-sm">{cartItem.item.name}</h4>
                  {cartItem.selectedVariants && cartItem.selectedVariants.length > 0 && (
                    <div className="mt-1 text-xs text-[var(--client-muted)]">
                      {cartItem.selectedVariants.map(variant => variant.name).join(', ')}
                    </div>
                  )}
                </div>
                <div className="ml-3 whitespace-nowrap text-sm font-medium text-[var(--client-accent)]">
                  {calculateItemPrice(cartItem).toLocaleString()} FCFA
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 rounded-[var(--client-button-radius)] border-[var(--client-control-border)] bg-[var(--client-control-surface)] text-[var(--client-control-text)] hover:bg-[var(--client-control-hover-surface)]"
                    aria-label={`Diminuer ${cartItem.item.name}`}
                    onClick={() => onUpdateQuantity(cartItem.item, cartItem.quantity - 1, cartItem.selectedVariants)}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="font-medium px-2">{cartItem.quantity}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 rounded-[var(--client-button-radius)] border-[var(--client-theme-accent)] bg-[var(--client-theme-accent)] text-[var(--client-theme-on-accent)] hover:brightness-95"
                    aria-label={`Augmenter ${cartItem.item.name}`}
                    onClick={() => onUpdateQuantity(cartItem.item, cartItem.quantity + 1, cartItem.selectedVariants)}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                
                {isExpress ? cartItem.quantity > 1 && (
                  <span className="text-xs text-[var(--client-muted)]">{(calculateItemPrice(cartItem) / cartItem.quantity).toLocaleString()} FCFA / unité</span>
                ) : <div className="text-sm text-[var(--client-text)]/75">
                  {cartItem.item.price.toLocaleString()} FCFA
                  {cartItem.selectedVariants && cartItem.selectedVariants.length > 0 && (
                    <span> + {cartItem.selectedVariants.reduce((total, variant) => total + variant.price, 0).toLocaleString()} FCFA</span>
                  )}
                </div>}
              </div>
            </div>
          ))}
        </div>
        
        <div data-testid="order-summary-footer" className="shrink-0">
          <Separator className="my-4 bg-[var(--client-border)]" />

          <div className="flex justify-between font-medium text-lg mb-4">
            <span>Total</span>
            <span>{total.toLocaleString()} FCFA</span>
          </div>

          <Button
            className="h-12 w-full rounded-[var(--client-button-radius)] bg-[var(--client-accent)] text-[var(--client-on-accent)] hover:brightness-90"
            onClick={() => setIsCheckoutModalOpen(true)}
          >
            {isExpress ? 'Confirmer la commande' : isCafePeach ? 'Passer la commande' : 'Finaliser la commande'}
          </Button>
        </div>
      </div>

      <CheckoutModal
        isOpen={isCheckoutModalOpen}
        onClose={() => setIsCheckoutModalOpen(false)}
        cartItems={cartItems}
        onOrderSuccess={handleOrderSuccess}
      />
    </>
  );
};

export default OrderSummary;
