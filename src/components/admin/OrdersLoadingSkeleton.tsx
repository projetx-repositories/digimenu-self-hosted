import React from "react";
import OrderCardSkeleton from "./OrderCardSkeleton";
import { useIsTablet } from "@/hooks/use-tablet";

interface OrdersLoadingSkeletonProps {
  count?: number;
}

const OrdersLoadingSkeleton: React.FC<OrdersLoadingSkeletonProps> = ({ count = 6 }) => {
  const isTablet = useIsTablet();
  
  return (
    <div className={`grid grid-cols-1 ${isTablet ? 'gap-4' : 'md:grid-cols-2 gap-6'}`}>
      {Array.from({ length: count }).map((_, index) => (
        <OrderCardSkeleton key={`skeleton-${index}`} />
      ))}
    </div>
  );
};

export default OrdersLoadingSkeleton;
