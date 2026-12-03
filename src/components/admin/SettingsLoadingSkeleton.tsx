import { Skeleton } from "@/components/ui/skeleton";

const SettingsLoadingSkeleton = () => (
  <section aria-busy="true" aria-label="Chargement des paramètres du restaurant" className="rounded-2xl border border-[#E8E6E0] bg-[#FCFCFA]">
    <div className="border-b border-[#E8E6E0] px-5 py-5 sm:px-6"><Skeleton className="h-5 w-44" /><Skeleton className="mt-2 h-4 w-80 max-w-full" /></div>
    <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
      <div className="space-y-4 rounded-xl border border-[#E8E6E0] bg-white p-5"><Skeleton className="h-5 w-40" /><Skeleton className="h-20 w-full rounded-xl" /><Skeleton className="h-12 w-full rounded-lg" /></div>
      <div className="flex flex-col items-center rounded-xl border border-[#E8E6E0] bg-white p-5"><Skeleton className="h-44 w-44 rounded-xl" /><Skeleton className="mt-4 h-10 w-full rounded-lg" /></div>
      <div className="lg:col-span-2 space-y-5 rounded-xl border border-[#E8E6E0] bg-white p-5"><Skeleton className="h-5 w-48" /><div className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-10 w-full rounded-lg" /><Skeleton className="h-10 w-full rounded-lg" /></div><Skeleton className="h-24 w-full rounded-lg" /></div>
    </div>
  </section>
);

export default SettingsLoadingSkeleton;
