
import React from "react";
import { Button } from "@/components/ui/button";
import { ShoppingCart } from "lucide-react";
import type { ClientThemeId } from "@/features/client-theme/catalog";

interface MobileCartButtonProps {
  totalItems: number;
  onClick: () => void;
  variant?: ClientThemeId;
}

const MobileCartButton: React.FC<MobileCartButtonProps> = ({ totalItems, onClick, variant: _variant = "classic" }) => {
  return (
    <div className="fixed bottom-6 right-6 z-40">
      <Button
        onClick={onClick}
        aria-label={`Ouvrir le panier, ${totalItems} article(s)`}
        className="h-14 w-14 rounded-[var(--client-button-radius)] bg-[var(--client-accent)] font-medium text-[var(--client-on-accent)] shadow-[0_8px_18px_rgb(15_23_42_/_0.16)] transition-[background-color,box-shadow] duration-150 hover:brightness-95 active:scale-[0.98]"
        size="icon"
      >
        <div className="relative">
          <ShoppingCart className="h-5 w-5" />
          {totalItems > 0 && (
            <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--client-heading)] text-xs font-bold text-[var(--client-on-heading)]">
              {totalItems > 99 ? '99+' : totalItems}
            </span>
          )}
        </div>
      </Button>
    </div>
  );
};

export default MobileCartButton;
