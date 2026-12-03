
import React from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Package, Truck, UtensilsCrossed } from "lucide-react";

interface DeliveryMethodSelectorProps {
  value: 'pickup' | 'delivery' | 'dine_in';
  onChange: (value: 'pickup' | 'delivery' | 'dine_in') => void;
  availableMethods: {
    pickup: boolean;
    delivery: boolean;
    dine_in: boolean;
  };
  disabled?: boolean;
}

const DeliveryMethodSelector: React.FC<DeliveryMethodSelectorProps> = ({
  value,
  onChange,
  availableMethods,
  disabled = false,
}) => {
  const methods = [
    {
      id: 'pickup' as const,
      label: 'À emporter',
      description: 'Retrait au restaurant',
      icon: Package,
      enabled: availableMethods.pickup,
    },
    {
      id: 'delivery' as const,
      label: 'Livraison',
      description: 'Livraison à domicile',
      icon: Truck,
      enabled: availableMethods.delivery,
    },
    {
      id: 'dine_in' as const,
      label: 'Sur place',
      description: 'Consommation au restaurant',
      icon: UtensilsCrossed,
      enabled: availableMethods.dine_in,
    },
  ];

  const enabledMethods = methods.filter(method => method.enabled);

  if (enabledMethods.length === 0) {
    return (
      <div className="p-4 text-center text-[var(--client-muted)]">
        Aucun mode de livraison disponible
      </div>
    );
  }

  if (enabledMethods.length === 1) {
    const singleMethod = enabledMethods[0];
    const Icon = singleMethod.icon;
    return (
      <Card className="border-[var(--client-accent)] bg-[var(--client-soft-surface)] text-[var(--client-text)]">
        <CardContent className="p-4">
          <div className="flex items-center space-x-3">
            <Icon className="h-5 w-5 text-[var(--client-accent)]" />
            <div>
              <p className="font-medium text-[var(--client-heading)]">{singleMethod.label}</p>
              <p className="text-sm text-[var(--client-muted)]">{singleMethod.description}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <RadioGroup 
      value={value} 
      onValueChange={onChange}
      disabled={disabled}
      className="space-y-3"
    >
      {enabledMethods.map((method) => {
        const Icon = method.icon;
        return (
          <div key={method.id} className="flex items-center space-x-2">
            <RadioGroupItem value={method.id} id={method.id} />
            <Label 
              htmlFor={method.id} 
              className="flex flex-1 cursor-pointer items-center space-x-3 rounded-lg border border-[var(--client-border)] p-3 hover:bg-[var(--client-soft-surface)]"
            >
              <Icon className="h-5 w-5 text-[var(--client-accent)]" />
              <div>
                <p className="font-medium">{method.label}</p>
                <p className="text-sm text-[var(--client-muted)]">{method.description}</p>
              </div>
            </Label>
          </div>
        );
      })}
    </RadioGroup>
  );
};

export default DeliveryMethodSelector;
