
import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import OrderModeFilter from "./order/OrderModeFilter";
import { Calendar, X } from "lucide-react";

export interface OrderFiltersState {
  search: string;
  status: string;
  deliveryMethod?: string; // Nouveau filtre
  dateFrom?: string;
  dateTo?: string;
  minAmount: string;
  maxAmount: string;
}

interface OrderFiltersProps {
  filters: OrderFiltersState;
  onFiltersChange: (filters: OrderFiltersState) => void;
  onReset: () => void;
}

const OrderFilters: React.FC<OrderFiltersProps> = ({
  filters,
  onFiltersChange,
  onReset,
}) => {
  const updateFilter = (key: keyof OrderFiltersState, value: string) => {
    onFiltersChange({
      ...filters,
      [key]: value,
    });
  };

  const hasActiveFilters = Object.values(filters).some(value => 
    value && value !== "all" && value !== ""
  );

  return (
    <section aria-label="Filtres des commandes">
      <Card>
      <CardContent className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Statut */}
          <div className="space-y-2">
            <Label>Statut</Label>
            <Select
              value={filters.status}
              onValueChange={(value) => updateFilter("status", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Tous les statuts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
                <SelectItem value="preparing">En préparation</SelectItem>
                <SelectItem value="ready">Prête</SelectItem>
                <SelectItem value="completed">Terminée</SelectItem>
                <SelectItem value="cancelled">Annulée</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Mode de livraison */}
          <div className="space-y-2">
            <Label>Mode de commande</Label>
            <OrderModeFilter
              value={filters.deliveryMethod || "all"}
              onChange={(value) => updateFilter("deliveryMethod", value)}
            />
          </div>

          {/* Montant minimum */}
          <div className="space-y-2">
            <Label htmlFor="minAmount">Montant min.</Label>
            <Input
              id="minAmount"
              type="number"
              placeholder="0"
              value={filters.minAmount}
              onChange={(e) => updateFilter("minAmount", e.target.value)}
            />
          </div>

          {/* Date de début */}
          <div className="space-y-2">
            <Label htmlFor="dateFrom">Date de début</Label>
            <div className="relative">
              <Input
                id="dateFrom"
                type="date"
                value={filters.dateFrom || ""}
                onChange={(e) => updateFilter("dateFrom", e.target.value)}
              />
              <Calendar className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Date de fin */}
          <div className="space-y-2">
            <Label htmlFor="dateTo">Date de fin</Label>
            <div className="relative">
              <Input
                id="dateTo"
                type="date"
                value={filters.dateTo || ""}
                onChange={(e) => updateFilter("dateTo", e.target.value)}
              />
              <Calendar className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Montant maximum */}
          <div className="space-y-2">
            <Label htmlFor="maxAmount">Montant max.</Label>
            <Input
              id="maxAmount"
              type="number"
              placeholder="100000"
              value={filters.maxAmount}
              onChange={(e) => updateFilter("maxAmount", e.target.value)}
            />
          </div>

          {/* Bouton de réinitialisation */}
          <div className="flex items-end">
            <Button
              variant="outline"
              onClick={onReset}
              disabled={!hasActiveFilters}
              className="w-full"
            >
              <X className="h-4 w-4 mr-2" />
              Réinitialiser
            </Button>
          </div>
        </div>
      </CardContent>
      </Card>
    </section>
  );
};

export default OrderFilters;
