import React from "react";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import * as restaurantService from "@/services/restaurantService";
import ThemeCustomizationTab from "@/components/admin/ThemeCustomizationTab";
import ThemeCustomizationLoadingSkeleton from "@/components/admin/ThemeCustomizationLoadingSkeleton";
import { Palette } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import PageLayout from "@/components/layouts/PageLayout";
import { Card, CardContent } from "@/components/ui/card";

const clientPagesDescription = "Personnalisez le style de vos pages Commande, Suivi et Contact";

const ThemeCustomizationPage = () => {
  const { user } = useAuth();

  const { data: restaurant, isLoading, error } = useQuery({
    queryKey: queryKeys.admin.restaurant,
    queryFn: restaurantService.getMyRestaurant,
    enabled: !!user,
  });

  if (isLoading) {
    return (
      <PageLayout
        title="Personnalisation"
        description={clientPagesDescription}
        icon={Palette}
      >
        <ThemeCustomizationLoadingSkeleton />
      </PageLayout>
    );
  }

  if (error || !restaurant) {
    return (
      <PageLayout
        title="Personnalisation"
        description={clientPagesDescription}
        icon={Palette}
      >
        <Card className="border-red-200">
          <CardContent className="pt-6">
            <div className="text-center space-y-2">
              <p className="text-red-600 font-medium">
                ❌ Erreur lors du chargement
              </p>
              <p className="text-sm text-gray-600">
                Impossible de récupérer les paramètres de personnalisation du restaurant.
              </p>
            </div>
          </CardContent>
        </Card>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Personnalisation"
      description={clientPagesDescription}
      icon={Palette}
    >
      <ThemeCustomizationTab restaurant={restaurant} />
    </PageLayout>
  );
};

export default ThemeCustomizationPage;

