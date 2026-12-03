
import React from "react";
import OrderSummary from "./OrderSummary";
import { CartItem } from "./OrderItem";
import { MenuItem } from "@/components/menu/MenuItemCard";
import { SelectedVariant } from "@/types/variant";
import type { ClientThemeId } from "@/features/client-theme/catalog";

interface MobileCartModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onUpdateQuantity: (item: MenuItem, newQuantity: number, selectedVariants?: SelectedVariant[]) => void;
  onOrderSuccess: () => void;
  variant?: ClientThemeId;
}

const MobileCartModal: React.FC<MobileCartModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  onUpdateQuantity,
  onOrderSuccess,
  variant = "classic",
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/50" role="dialog" aria-modal="true" aria-label="Panier">
      <div className="max-h-[80vh] w-full overflow-y-auto rounded-t-[var(--client-card-radius)] bg-[var(--client-surface)]">
        <OrderSummary
          cartItems={cartItems}
          onUpdateQuantity={onUpdateQuantity}
          onClose={onClose}
          showCloseButton={true}
          onOrderSuccess={onOrderSuccess}
          variant={variant}
        />
      </div>
    </div>
  );
};

export default MobileCartModal;
