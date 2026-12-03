
import { useState } from "react";
import { CartItem } from "@/components/order/OrderItem";
import { MenuItem } from "@/components/menu/MenuItemCard";
import { SelectedVariant } from "@/types/variant";
import { toast } from "sonner";
import { logger } from "@/utils/logger";
import { trackUserAction, trackError } from "@/hooks/usePerformanceMonitoring";

export function useCart() {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const addToCart = (item: MenuItem, selectedVariants: SelectedVariant[] = []) => {
    try {
      setCartItems(prevItems => {
        const existingItemIndex = prevItems.findIndex(cartItem => 
          cartItem.item.id === item.id && 
          JSON.stringify(cartItem.selectedVariants) === JSON.stringify(selectedVariants)
        );
        
        if (existingItemIndex !== -1) {
          const updatedItems = [...prevItems];
          const existing = updatedItems[existingItemIndex];
          updatedItems[existingItemIndex] = { ...existing, quantity: existing.quantity + 1 };
          return updatedItems;
        } else {
          return [...prevItems, { item, quantity: 1, selectedVariants }];
        }
      });
      
      const variantsText = selectedVariants.length > 0 
        ? ` (${selectedVariants.map(v => v.name).join(', ')})` 
        : '';
      
      toast.success(`${item.name}${variantsText} ajouté au panier`);
      
      // Track user action
      trackUserAction('add_to_cart', {
        itemId: item.id,
        itemName: item.name,
        variants: selectedVariants.map(v => v.name),
        price: item.price,
      });
      
    } catch (error) {
      logger.error('Erreur lors de l\'ajout au panier', { error, item });
      toast.error('Erreur lors de l\'ajout au panier');
      trackError(error as Error, { action: 'add_to_cart', itemId: item.id });
    }
  };

  const updateCartItemQuantity = (item: MenuItem, newQuantity: number, selectedVariants: SelectedVariant[] = []) => {
    try {
      if (newQuantity === 0) {
        setCartItems(prevItems => 
          prevItems.filter(cartItem => 
            !(cartItem.item.id === item.id && 
              JSON.stringify(cartItem.selectedVariants) === JSON.stringify(selectedVariants))
          )
        );
        
        trackUserAction('remove_from_cart', {
          itemId: item.id,
          itemName: item.name,
        });
      } else {
        setCartItems(prevItems =>
          prevItems.map(cartItem =>
            cartItem.item.id === item.id && 
            JSON.stringify(cartItem.selectedVariants) === JSON.stringify(selectedVariants)
              ? { ...cartItem, quantity: newQuantity }
              : cartItem
          )
        );
        
        trackUserAction('update_cart_quantity', {
          itemId: item.id,
          itemName: item.name,
          newQuantity,
        });
      }
    } catch (error) {
      logger.error('Erreur lors de la mise à jour du panier', { error, item, newQuantity });
      toast.error('Erreur lors de la mise à jour du panier');
      trackError(error as Error, { action: 'update_cart_quantity', itemId: item.id });
    }
  };

  const clearCart = () => {
    try {
      setCartItems([]);
      trackUserAction('clear_cart', { itemCount: cartItems.length });
    } catch (error) {
      logger.error('Erreur lors du vidage du panier', { error });
      trackError(error as Error, { action: 'clear_cart' });
    }
  };

  const getTotalItems = () => {
    try {
      return cartItems.reduce((total, item) => total + item.quantity, 0);
    } catch (error) {
      logger.error('Erreur lors du calcul du total', { error });
      return 0;
    }
  };

  return {
    cartItems,
    addToCart,
    updateCartItemQuantity,
    clearCart,
    getTotalItems
  };
}
