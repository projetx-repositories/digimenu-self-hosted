
import React from "react";
import { Button } from "@/components/ui/button";

interface OrderFormSubmitProps {
  isSubmitting: boolean;
  isValidToSubmit: boolean;
  className?: string;
}

const OrderFormSubmit: React.FC<OrderFormSubmitProps> = ({
  isSubmitting,
  isValidToSubmit,
  className = "w-full",
}) => {
  return (
    <Button
      type="submit"
      className={`${className} bg-[var(--client-accent)] text-[var(--client-on-accent)] hover:brightness-95`}
      disabled={!isValidToSubmit}
    >
      {isSubmitting ? "Création de la commande…" : "Confirmer la commande"}
    </Button>
  );
};

export default OrderFormSubmit;
