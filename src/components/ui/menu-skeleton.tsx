
import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";

export const MenuItemSkeleton = () => {
  const isMobile = useIsMobile();
  
  return (
    <div className="overflow-hidden rounded-lg border">
      <Skeleton className={`${isMobile ? 'aspect-[4/3]' : 'aspect-video'} w-full`} />
      <div className={`${isMobile ? 'p-2.5' : 'p-5'} space-y-2`}>
        <Skeleton className={`h-4 w-3/4`} />
        <Skeleton className={`h-3 w-full`} />
        <Skeleton className={`h-3 w-2/3`} />
        <div className="flex justify-between items-center mt-3">
          <Skeleton className={`h-4 w-1/3`} />
          <Skeleton className={`${isMobile ? 'h-9' : 'h-11'} w-24`} />
        </div>
      </div>
    </div>
  );
};

export const MenuSkeletonGrid = () => {
  const isMobile = useIsMobile();
  
  return (
    <div className={`grid ${isMobile ? 'grid-cols-2 gap-2.5' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6'} ${isMobile ? 'mt-4' : 'mt-6'}`}>
      {Array.from({ length: 6 }).map((_, index) => (
        <MenuItemSkeleton key={index} />
      ))}
    </div>
  );
};

export const CategoryTabsSkeleton = () => {
  const isMobile = useIsMobile();
  
  return (
    <div className={`${isMobile ? 'mb-4' : 'mb-6'} overflow-x-auto`}>
      <div className={`bg-sapidite-cream ${isMobile ? 'h-9 p-0.5' : 'h-auto p-1'} w-full flex space-x-2 rounded-lg`}>
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className={`${isMobile ? 'h-8 px-2.5' : 'h-10 px-4'} flex-1 min-w-20`} />
        ))}
      </div>
    </div>
  );
};
