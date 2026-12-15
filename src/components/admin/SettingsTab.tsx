import React from "react";
import { Tab } from "@headlessui/react";
import { useQuery } from "@tanstack/react-query";
import { Store, Truck, TicketPercent } from "lucide-react";
import CouponsTab from "./CouponsTab";
import DeliverySettingsTab from "./DeliverySettingsTab";
import RestaurantTab from "./RestaurantTab";
import SettingsLoadingSkeleton from "./SettingsLoadingSkeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { queryKeys } from "@/lib/queryKeys";
import * as restaurantService from "@/services/restaurantService";

const SettingsTab: React.FC = () => {
  const { user } = useAuth();
  const { data: restaurant, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.admin.restaurant,
    queryFn: restaurantService.getMyRestaurant,
    enabled: !!user,
  });

  const tabClasses = (selected: boolean) =>
    `inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none ${
      selected
        ? "bg-primary/10 text-primary"
        : "text-muted-foreground hover:bg-muted hover:text-foreground"
    }`;

  return (
    <div data-settings-shell="true" className="space-y-6">
      <Tab.Group>
        <Tab.List aria-label="Sections des paramètres" className="grid grid-cols-1 gap-1 rounded-lg border border-border bg-card p-1 sm:inline-flex">
          <Tab data-settings-tab="order-modes" className={({ selected }) => tabClasses(selected)}>
            <Truck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Modes de commande
          </Tab>
          <Tab data-settings-tab="restaurant-profile" className={({ selected }) => tabClasses(selected)}>
            <Store className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Mon restaurant
          </Tab>
          <Tab data-settings-tab="coupons" className={({ selected }) => tabClasses(selected)}>
            <TicketPercent className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Codes promo
          </Tab>
        </Tab.List>

        <Tab.Panels className="mt-6">
          <Tab.Panel>
            <DeliverySettingsTab />
          </Tab.Panel>
          <Tab.Panel>
            {isLoading ? (
              <SettingsLoadingSkeleton />
            ) : error || !restaurant ? (
              <Card role="alert" className="shadow-none">
                <CardContent className="pt-6 text-center">
                  <p className="font-medium text-red-600">
                    Impossible de récupérer les informations du restaurant.
                  </p>
                  <Button type="button" variant="link" onClick={() => void refetch()} className="mt-3 min-h-11">Réessayer</Button>
                </CardContent>
              </Card>
            ) : (
              <RestaurantTab restaurant={restaurant} />
            )}
          </Tab.Panel>
          <Tab.Panel><CouponsTab /></Tab.Panel>
        </Tab.Panels>
      </Tab.Group>
    </div>
  );
};

export default SettingsTab;
