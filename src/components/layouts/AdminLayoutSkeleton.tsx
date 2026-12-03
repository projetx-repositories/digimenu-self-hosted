import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

const AdminLayoutSkeleton: React.FC = () => {
  return (
    <div className="min-h-screen w-full">
      {/* Header */}
      <div className="h-12 border-b flex items-center px-4 gap-2">
        <Skeleton className="h-8 w-8" />
        <div className="h-4 w-px bg-border mx-2" />
        <Skeleton className="h-5 w-32" />
      </div>
      
      {/* Content Area */}
      <div className="p-4 md:p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Skeleton className="h-32 w-full rounded-lg" />
          <Skeleton className="h-32 w-full rounded-lg" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
};

export default AdminLayoutSkeleton;
