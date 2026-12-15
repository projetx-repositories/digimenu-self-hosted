import React, { useState, useMemo, useEffect } from "react";
import { Order, OrderStatus } from "@/types/order";
import AdminOrder from "./AdminOrder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { filterActiveOrders, filterCompletedOrders } from "@/utils/orderUtils";
import OrderFilters, { OrderFiltersState } from "./OrderFilters";
import OrdersPagination from "./OrdersPagination";
import { Download, FileText, FileSpreadsheet, ChevronDown, ShoppingCart } from "lucide-react";
import { useAdminRealtime } from "@/contexts/AdminRealtimeContext";
import { useAdminPreferences } from "@/hooks/persistence/useAdminPreferences";
import { exportOrders } from "@/utils/orderExport";
import { useToast } from "@/hooks/use-toast";
import { logger } from "@/utils/logger";
import { useIsTablet } from "@/hooks/use-tablet";
import OrdersLoadingSkeleton from "./OrdersLoadingSkeleton";
import AdminPageHeader from "./AdminPageHeader";
import AdminSearchInput from "./AdminSearchInput";
import AdminRealtimeStatus from "./AdminRealtimeStatus";
interface OrdersTabProps {
  sessionsPanel?: React.ReactNode;
  orders: Order[];
  isLoading?: boolean;
  onStatusChange?: (orderId: string, newStatus: OrderStatus) => void;
  onUpdateOrderStatus?: (orderId: string, status: OrderStatus) => void;
  pendingOrderIds?: ReadonlySet<string>;
}
const OrdersTab: React.FC<OrdersTabProps> = ({
  orders,
  isLoading = false,
  onStatusChange,
  onUpdateOrderStatus,
  pendingOrderIds,
  sessionsPanel,
}) => {
  const isTablet = useIsTablet();
  const {
    toast
  } = useToast();
  const {
    preferences,
    updateOrderFilters,
    updatePagination,
    updateActiveOrderTab
  } = useAdminPreferences();
  const { connectionState, lastOrderEvent } = useAdminRealtime();

  // Utiliser les préférences persistantes
  const [activeOrderTab, setActiveOrderTab] = useState<"active" | "completed">(preferences.activeOrderTab);
  const [currentPage, setCurrentPage] = useState(preferences.ordersPagination.currentPage);
  const [itemsPerPage, setItemsPerPage] = useState(preferences.ordersPagination.itemsPerPage);
  const [filters, setFilters] = useState<OrderFiltersState>(preferences.orderFilters);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);

  // Synchroniser l'état local lorsque les préférences sont chargées ou changent
  useEffect(() => {
    setActiveOrderTab(preferences.activeOrderTab);
    setFilters(preferences.orderFilters);
    setCurrentPage(preferences.ordersPagination.currentPage);
    setItemsPerPage(preferences.ordersPagination.itemsPerPage);
  }, [preferences]);

  useEffect(() => {
    if (!lastOrderEvent) return;

    setHighlightedOrderId(lastOrderEvent.id);
    const timeoutId = window.setTimeout(() => setHighlightedOrderId(null), 2500);
    return () => window.clearTimeout(timeoutId);
  }, [lastOrderEvent]);

  // Synchroniser les changements d'onglet avec les préférences
  useEffect(() => {
    if (activeOrderTab !== preferences.activeOrderTab) {
      setActiveOrderTab(preferences.activeOrderTab);
    }
  }, [preferences.activeOrderTab, activeOrderTab]);

  // Fonction pour filtrer les commandes
  const filteredOrders = useMemo(() => {
    let result = activeOrderTab === "active" ? filterActiveOrders(orders) : filterCompletedOrders(orders);

    // Filtre par recherche
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      result = result.filter(order => order.id.toLowerCase().includes(searchLower) || order.customerName.toLowerCase().includes(searchLower) || order.customerPhone.includes(filters.search));
    }
    if (filters.status !== "all") {
      result = result.filter(order => order.status === filters.status);
    }
    if (filters.deliveryMethod && filters.deliveryMethod !== "all") {
      result = result.filter(order => {
        const orderDeliveryMethod =
          order.delivery_method ??
          (order as { deliveryMethod?: 'pickup' | 'delivery' | 'dine_in' }).deliveryMethod;
        return orderDeliveryMethod === filters.deliveryMethod;
      });
    }
    if (filters.dateFrom) {
      result = result.filter(order => {
        const orderDate = new Date(order.createdAt);
        const fromDate = new Date(filters.dateFrom!);
        fromDate.setHours(0, 0, 0, 0);
        return orderDate >= fromDate;
      });
    }
    if (filters.dateTo) {
      result = result.filter(order => {
        const orderDate = new Date(order.createdAt);
        const toDate = new Date(filters.dateTo!);
        toDate.setHours(23, 59, 59, 999);
        return orderDate <= toDate;
      });
    }
    if (filters.minAmount) {
      result = result.filter(order => order.total >= parseInt(filters.minAmount));
    }
    if (filters.maxAmount) {
      result = result.filter(order => order.total <= parseInt(filters.maxAmount));
    }
    return result;
  }, [orders, activeOrderTab, filters]);

  // Pagination
  const totalPages = filteredOrders.length === 0 ? 1 : Math.ceil(filteredOrders.length / itemsPerPage);
  
  // S'assurer que currentPage est valide
  const validCurrentPage = Math.max(1, Math.min(currentPage, totalPages));
  const startIndex = (validCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedOrders = filteredOrders.slice(startIndex, endIndex);

  // Reset pagination when filters change or tab changes
  useEffect(() => {
    if (currentPage !== 1) {
      setCurrentPage(1);
      updatePagination({
        currentPage: 1,
        itemsPerPage
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, activeOrderTab]);
  
  // Adjust current page if it exceeds total pages
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      const newPage = totalPages;
      setCurrentPage(newPage);
      updatePagination({
        currentPage: newPage,
        itemsPerPage
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalPages]);
  const handleStatusChange = (orderId: string, status: OrderStatus) => {
    if (onStatusChange) {
      onStatusChange(orderId, status);
    } else if (onUpdateOrderStatus) {
      onUpdateOrderStatus(orderId, status);
    }
  };
  const handleResetFilters = () => {
    const defaultFilters: OrderFiltersState = {
      search: "",
      status: "all",
      deliveryMethod: "all",
      dateFrom: undefined,
      dateTo: undefined,
      minAmount: "",
      maxAmount: ""
    };
    setFilters(defaultFilters);
    updateOrderFilters(defaultFilters);
  };
  const handleFiltersChange = (newFilters: OrderFiltersState) => {
    setFilters(newFilters);
    updateOrderFilters(newFilters);
  };
  const handleTabChange = (tab: "active" | "completed") => {
    setActiveOrderTab(tab);
    updateActiveOrderTab(tab);
  };
  const handlePageChange = (page: number) => {
    // S'assurer que la page est valide
    const validPage = Math.max(1, Math.min(page, totalPages));
    if (validPage !== currentPage) {
      setCurrentPage(validPage);
      updatePagination({
        currentPage: validPage,
        itemsPerPage
      });
    }
  };
  const handleItemsPerPageChange = (newItemsPerPage: number) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    updatePagination({
      currentPage: 1,
      itemsPerPage: newItemsPerPage
    });
  };
  const handleExport = (format: 'csv' | 'pdf' | 'json') => {
    try {
      logger.info('Starting order export', {
        orderCount: filteredOrders.length,
        format
      });
      const dateRange = filters.dateFrom && filters.dateTo ? {
        from: new Date(filters.dateFrom),
        to: new Date(filters.dateTo)
      } : undefined;
      exportOrders(filteredOrders, {
        format,
        dateRange,
        includeItems: true
      });
      const formatLabel = format === 'pdf' ? 'PDF' : format === 'csv' ? 'CSV' : 'JSON';
      toast({
        title: "Export réussi",
        description: `${filteredOrders.length} commandes exportées en ${formatLabel}`
      });
    } catch (error) {
      logger.error('Export failed', {
        error
      });
      toast({
        title: "Erreur d'export",
        description: "Impossible d'exporter les commandes",
        variant: "destructive"
      });
    }
  };
  const activeOrders = filterActiveOrders(orders);
  const completedOrders = filterCompletedOrders(orders);
  return <div className="space-y-6">
      <AdminPageHeader
        title="Commandes"
        description="Suivez, filtrez et mettez à jour les commandes du restaurant."
        icon={ShoppingCart}
        toolbar={
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <AdminRealtimeStatus state={connectionState} />
            <AdminSearchInput
              value={filters.search}
              onValueChange={(search) => handleFiltersChange({ ...filters, search })}
              placeholder="Rechercher par ID, nom ou téléphone..."
            />
          </div>
        }
      />

      {sessionsPanel}
      <Tabs defaultValue="active" value={activeOrderTab} onValueChange={handleTabChange}>
        <div className="overflow-x-auto">
            <TabsList aria-label="Navigation des commandes" className="h-auto min-h-11 rounded-lg border border-border bg-card">
              <TabsTrigger value="active" className="min-h-9 rounded-md data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none">
                Commandes actives
                {activeOrders.length > 0 && <Badge variant="outline" className="ml-2 border-primary/20 bg-primary/10 text-primary">{activeOrders.length}</Badge>}
              </TabsTrigger>
              <TabsTrigger value="completed" className="min-h-9 rounded-md data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none">
                Historique
                <Badge variant="outline" className="ml-2 border-border bg-background text-muted-foreground">{completedOrders.length}</Badge>
              </TabsTrigger>
            </TabsList>
        </div>

        <OrderFilters filters={filters} onFiltersChange={handleFiltersChange} onReset={handleResetFilters} />
        <div className="mt-3 flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button data-onboarding="orders-export" variant="outline" disabled={filteredOrders.length === 0} className="min-h-11 w-full sm:w-auto">
                <Download className="h-4 w-4" />
                <span>Exporter ({filteredOrders.length})</span>
                <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => handleExport('pdf')} className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                <span>Exporter en PDF</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('csv')} className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4" />
                <span>Exporter en CSV</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        
        <TabsContent value="active" className="mt-6">
          {isLoading ? (
            <OrdersLoadingSkeleton count={itemsPerPage} />
          ) : paginatedOrders.length === 0 ? <Card>
              <CardContent className="pt-6 text-center">
                <p className="text-gray-500">
                  {filteredOrders.length === 0 && activeOrders.length === 0 ? "Aucune commande active pour le moment." : "Aucune commande ne correspond aux critères de recherche."}
                </p>
              </CardContent>
            </Card> : <>
              <div className={`grid grid-cols-1 ${isTablet ? 'gap-4' : 'md:grid-cols-2 gap-6'}`}>
                {paginatedOrders.map(order => <AdminOrder key={order.id} order={order} onStatusChange={handleStatusChange} isStatusUpdating={pendingOrderIds?.has(order.id)} isRealtimeUpdate={highlightedOrderId === order.id} />)}
              </div>
              
              {filteredOrders.length > itemsPerPage && <div className={isTablet ? 'mt-4' : 'mt-6'}>
                  <OrdersPagination currentPage={validCurrentPage} totalPages={totalPages} totalItems={filteredOrders.length} itemsPerPage={itemsPerPage} onPageChange={handlePageChange} onItemsPerPageChange={handleItemsPerPageChange} />
                </div>}
            </>}
        </TabsContent>
        
        <TabsContent value="completed" className={isTablet ? 'mt-4' : 'mt-6'}>
          {isLoading ? (
            <OrdersLoadingSkeleton count={itemsPerPage} />
          ) : paginatedOrders.length === 0 ? <Card>
              <CardContent className={`text-center ${isTablet ? 'pt-4 px-4 pb-4' : 'pt-6'}`}>
                <p className="text-gray-500">
                  {filteredOrders.length === 0 && completedOrders.length === 0 ? "Aucune commande dans l'historique." : "Aucune commande ne correspond aux critères de recherche."}
                </p>
              </CardContent>
            </Card> : <>
              <div className={`grid grid-cols-1 ${isTablet ? 'gap-4' : 'md:grid-cols-2 gap-6'}`}>
                {paginatedOrders.map(order => <AdminOrder key={order.id} order={order} onStatusChange={handleStatusChange} isStatusUpdating={pendingOrderIds?.has(order.id)} isRealtimeUpdate={highlightedOrderId === order.id} />)}
              </div>
              
              {filteredOrders.length > itemsPerPage && <div className={isTablet ? 'mt-4' : 'mt-6'}>
                  <OrdersPagination currentPage={validCurrentPage} totalPages={totalPages} totalItems={filteredOrders.length} itemsPerPage={itemsPerPage} onPageChange={handlePageChange} onItemsPerPageChange={handleItemsPerPageChange} />
                </div>}
            </>}
        </TabsContent>
      </Tabs>
    </div>;
};
export default OrdersTab;
