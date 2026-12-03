import React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsTablet } from "@/hooks/use-tablet";

const OrderCardSkeleton: React.FC = () => {
  const isTablet = useIsTablet();
  
  return (
    <Card className="overflow-hidden">
      <CardHeader className={isTablet ? 'pb-2.5 px-4 pt-4' : 'pb-3'}>
        <div className="flex justify-between items-start">
          <div className="space-y-2 flex-1">
            {/* ID et badges */}
            <div className="flex items-center gap-2 flex-wrap">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
          </div>
          {/* Temps */}
          <Skeleton className="h-4 w-16" />
        </div>
      </CardHeader>
      
      <CardContent className={`${isTablet ? 'space-y-3 px-4 pb-4' : 'space-y-4'}`}>
        {/* Informations client */}
        <div className={`grid ${isTablet ? 'grid-cols-1 gap-2' : 'grid-cols-2 gap-3'}`}>
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>

        {/* Items */}
        <div className="space-y-2">
          <Skeleton className="h-4 w-20" />
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </div>

        {/* Total et actions */}
        <div className="flex justify-between items-center pt-2 border-t">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-5 w-20" />
          </div>
          <div className="flex gap-2">
            <Skeleton className={`${isTablet ? 'h-9 w-24' : 'h-10 w-28'}`} />
            <Skeleton className={`${isTablet ? 'h-9 w-9' : 'h-10 w-10'}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default OrderCardSkeleton;
