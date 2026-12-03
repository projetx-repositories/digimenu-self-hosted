import { Skeleton } from "@/components/ui/skeleton";

const TablesLoadingSkeleton = () => (
  <div className="space-y-6">
    <div className="flex items-center justify-between gap-4">
      <Skeleton className="h-7 w-44" />
      <Skeleton className="h-10 w-36 rounded-md" />
    </div>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="space-y-3 rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-16" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <div className="flex gap-2">
            <Skeleton className="h-8 flex-1 rounded-md" />
            <Skeleton className="h-8 w-8 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default TablesLoadingSkeleton;
