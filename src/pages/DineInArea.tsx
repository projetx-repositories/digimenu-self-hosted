import { Link } from "react-router-dom";
import { ArrowLeft, MapPinned } from "lucide-react";
import DineInAreaEditor from "@/components/admin/DineInAreaEditor";
import PageLayout from "@/components/layouts/PageLayout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";

const DineInAreaPage = () => {
  const { restaurantId, isLoading, isAdminLoading } = useAuth();

  return (
    <PageLayout
      title="Périmètre du restaurant"
      description="Tracez la zone utilisée pour vérifier les commandes sur place."
      icon={MapPinned}
      action={
        <Button asChild variant="outline" className="min-h-11">
          <Link to="/admin/settings"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Modes de commande</Link>
        </Button>
      }
    >
      {isLoading || isAdminLoading ? (
        <section aria-busy="true" aria-label="Chargement du périmètre" className="flex flex-col overflow-hidden rounded-xl border border-border bg-card lg:min-h-[580px] lg:flex-row">
          <div className="order-2 space-y-5 border-t border-border p-5 lg:order-1 lg:w-[340px] lg:shrink-0 lg:border-r lg:border-t-0">
            <Skeleton className="h-10 w-52 max-w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
          <Skeleton className="order-1 h-[56dvh] min-h-[350px] flex-1 rounded-none lg:order-2 lg:h-auto" />
        </section>
      ) : restaurantId ? (
        <DineInAreaEditor restaurantId={restaurantId} />
      ) : (
        <div role="alert" className="rounded-xl border border-border bg-card p-6 text-sm text-foreground">
          Aucun restaurant associé à ce compte. Revenez aux paramètres et réessayez après avoir actualisé la page.
        </div>
      )}
    </PageLayout>
  );
};

export default DineInAreaPage;
