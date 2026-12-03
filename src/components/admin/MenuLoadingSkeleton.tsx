import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import MenuItemSkeleton from "./MenuItemSkeleton";

interface MenuLoadingSkeletonProps {
  count?: number;
}

const MenuLoadingSkeleton: React.FC<MenuLoadingSkeletonProps> = ({ count = 8 }) => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-10 w-40 rounded-md" />
      </div>

      {/* Filters/Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-24 rounded-md flex-shrink-0" />
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {Array.from({ length: count }).map((_, index) => (
          <MenuItemSkeleton key={`menu-skeleton-${index}`} />
        ))}
      </div>
    </div>
  );
};

export default MenuLoadingSkeleton;
