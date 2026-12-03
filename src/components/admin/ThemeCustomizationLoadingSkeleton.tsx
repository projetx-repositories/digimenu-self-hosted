import { Skeleton } from "@/components/ui/skeleton";

const ThemeCustomizationLoadingSkeleton = () => (
  <div aria-busy="true" aria-label="Chargement de la personnalisation" className="space-y-8">
    <section className="overflow-hidden rounded-2xl border border-[#E8E6E0] bg-[#FCFCFA]">
      <div className="space-y-2 border-b border-[#E8E6E0] px-5 py-5 sm:px-6">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><Skeleton className="h-9 w-9 rounded-lg" /><div className="space-y-2"><Skeleton className="h-5 w-48" /><Skeleton className="h-4 w-64 max-w-full" /></div></div>
          <Skeleton className="h-10 w-40 rounded-lg" />
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {[0, 1].map((index) => <div key={index} className="overflow-hidden rounded-2xl border border-[#E8E6E0] bg-white"><Skeleton className="aspect-[16/8] w-full rounded-none" /><div className="space-y-3 p-5"><Skeleton className="h-5 w-28" /><Skeleton className="h-4 w-full" /><Skeleton className="h-10 w-full rounded-lg" /></div></div>)}
        </div>
      </div>
    </section>

    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
      {[0, 1].map((index) => <section key={index} className="rounded-2xl border border-[#E8E6E0] bg-[#FCFCFA] p-5 sm:p-6"><div className="flex items-center gap-3"><Skeleton className="h-9 w-9 rounded-lg" /><div className="space-y-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-56 max-w-full" /></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><Skeleton className="h-12 w-full rounded-lg" /><Skeleton className="h-12 w-full rounded-lg" /></div></section>)}
    </div>
  </div>
);

export default ThemeCustomizationLoadingSkeleton;
