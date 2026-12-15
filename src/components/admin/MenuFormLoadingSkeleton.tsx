import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const MenuFormLoadingSkeleton = () => (
  <div className="space-y-6" aria-label="Chargement du formulaire du plat">
    <div className="space-y-3 border-b pb-5">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72 max-w-full" />
    </div>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
      <Card>
        <CardHeader className="border-b"><Skeleton className="h-5 w-40" /></CardHeader>
        <CardContent className="space-y-5 pt-6">
          <div className="space-y-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-10 w-full" /></div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-10 w-full" /></div>
            <div className="space-y-2"><Skeleton className="h-4 w-16" /><Skeleton className="h-10 w-full" /></div>
          </div>
          <div className="space-y-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-24 w-full" /></div>
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
      <div className="space-y-5">
        <Card><CardContent className="space-y-4 pt-6"><Skeleton className="h-5 w-28" /><Skeleton className="h-48 w-full" /></CardContent></Card>
        <Card><CardContent className="space-y-4 pt-6"><Skeleton className="h-5 w-36" /><Skeleton className="h-14 w-full" /></CardContent></Card>
      </div>
    </div>
    <div className="flex justify-end border-t pt-3"><Skeleton className="h-11 w-52" /></div>
  </div>
);

export default MenuFormLoadingSkeleton;
