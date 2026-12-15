import { Skeleton } from "@/components/ui/skeleton";

const DeliverySettingsLoadingSkeleton = () => (
  <section aria-busy="true" aria-label="Chargement des modes de commande" className="rounded-xl border border-border bg-card p-4 sm:p-6">
    <div className="flex items-center justify-between gap-3">
      <Skeleton className="h-6 w-36" />
      <Skeleton className="h-4 w-20" />
    </div>
    <div className="mt-4 divide-y divide-border border-y border-border">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4 py-3">
          <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-20 max-w-full" />
            <Skeleton className="h-3 w-36 max-w-full" />
          </div>
          <Skeleton className="h-6 w-11 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
    <Skeleton className="mt-6 h-11 w-full sm:ml-auto sm:w-48" />
  </section>
);

export default DeliverySettingsLoadingSkeleton;
