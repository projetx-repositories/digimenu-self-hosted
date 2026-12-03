
import { Skeleton } from "@/components/ui/skeleton";

const DishCardSkeleton = () => {
  return (
    <div className="bg-white rounded-lg overflow-hidden shadow-lg">
      <Skeleton className="h-32 sm:h-56 w-full" />
      <div className="p-3 sm:p-6 border-t-4 border-sapidite-or">
        <Skeleton className="h-4 sm:h-6 w-3/4 mb-1 sm:mb-2" />
        <Skeleton className="h-3 sm:h-4 w-full mb-1" />
        <Skeleton className="h-3 sm:h-4 w-2/3 mb-2 sm:mb-4" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 sm:h-5 w-20" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
    </div>
  );
};

export default DishCardSkeleton;
