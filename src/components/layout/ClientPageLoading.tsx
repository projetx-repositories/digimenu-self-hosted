import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";

type ClientPageLoadingVariant = "default" | "tracking" | "detail";

interface ClientPageLoadingProps {
  message?: string;
  variant?: ClientPageLoadingVariant;
  withTopOffset?: boolean;
}

const ClientPageLoading: React.FC<ClientPageLoadingProps> = ({
  message = "Chargement en cours...",
  variant = "default",
  withTopOffset = false,
}) => {
  const isMobile = useIsMobile();

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        withTopOffset
          ? `w-full flex-1 ${isMobile ? "pt-14" : "pt-16 md:pt-20"}`
          : "min-h-svh w-full flex-1 bg-[#F7F7F5]"
      }
    >
      {!withTopOffset && (
        <div className="h-14 border-b border-sapidite-beige/50 bg-white" />
      )}

      <div className={`container-custom ${withTopOffset ? "py-8 md:py-12" : "py-10 md:py-14"}`}>
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="text-center space-y-3">
            <div className="mx-auto h-10 w-10 rounded-full border-4 border-sapidite-or/30 border-t-sapidite-or animate-spin" />
            {message ? <p className="text-sm text-gray-600">{message}</p> : null}
            <Skeleton className={`${isMobile ? "h-7 w-48" : "h-9 w-64"} mx-auto`} />
            <Skeleton className={`${isMobile ? "h-5 w-72" : "h-6 w-96"} mx-auto`} />
          </div>

          {variant === "tracking" && (
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="flex gap-2">
                <Skeleton className="h-10 flex-1 rounded-md" />
                <Skeleton className="h-10 flex-1 rounded-md" />
              </div>
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-32 rounded-md" />
            </div>
          )}

          {variant === "detail" && (
            <div className="space-y-6">
              <div className="rounded-lg border border-sapidite-beige/40 bg-white p-6 space-y-4">
                <Skeleton className="h-8 w-8 mx-auto rounded-full" />
                <Skeleton className="h-7 w-56 mx-auto" />
                <Skeleton className="h-5 w-64 mx-auto" />
                <Skeleton className="h-2 w-full" />
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>

              <div className="rounded-lg border border-sapidite-beige/40 bg-white p-6 space-y-4">
                <div className="flex justify-between items-center">
                  <Skeleton className="h-6 w-40" />
                  <div className="flex gap-2">
                    <Skeleton className="h-6 w-24 rounded-full" />
                    <Skeleton className="h-6 w-24 rounded-full" />
                  </div>
                </div>
                <Skeleton className="h-4 w-48" />

                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={`detail-row-${i}`} className="flex justify-between border-b pb-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {variant === "default" && (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClientPageLoading;
