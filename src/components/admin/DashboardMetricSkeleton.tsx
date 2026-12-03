import React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsTablet } from "@/hooks/use-tablet";

const DashboardMetricSkeleton: React.FC = () => {
  const isTablet = useIsTablet();
  
  return (
    <Card>
      <CardHeader className={`flex flex-row items-center justify-between space-y-0 ${isTablet ? 'pb-1.5' : 'pb-2'}`}>
        <Skeleton className={`${isTablet ? 'h-3 w-24' : 'h-4 w-32'}`} />
        <Skeleton className="h-4 w-4 rounded" />
      </CardHeader>
      <CardContent>
        <Skeleton className={`${isTablet ? 'h-6 w-20 mb-1' : 'h-7 w-24 mb-1'}`} />
        <Skeleton className="h-3 w-32" />
      </CardContent>
    </Card>
  );
};

export default DashboardMetricSkeleton;
