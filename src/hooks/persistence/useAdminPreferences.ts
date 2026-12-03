
import { usePersistenceEngine } from './usePersistenceEngine';
import { OrderFiltersState } from '@/components/admin/OrderFilters';

export interface AdminPreferences {
  orderFilters: OrderFiltersState;
  ordersPagination: {
    currentPage: number;
    itemsPerPage: number;
  };
  activeOrderTab: 'active' | 'completed';
  lastVisitedTab: string;
  dashboardSettings: {
    metricsVisible: boolean;
    chartsVisible: boolean;
  };
}

const defaultPreferences: AdminPreferences = {
  orderFilters: {
    search: "",
    status: "all",
    deliveryMethod: "all",
    dateFrom: undefined,
    dateTo: undefined,
    minAmount: "",
    maxAmount: "",
  },
  ordersPagination: {
    currentPage: 1,
    itemsPerPage: 10,
  },
  activeOrderTab: 'active',
  lastVisitedTab: 'dashboard',
  dashboardSettings: {
    metricsVisible: true,
    chartsVisible: true,
  },
};

export function useAdminPreferences() {
  const {
    data: preferences,
    isLoading,
    error,
    saveData: savePreferences,
    clearData: clearPreferences
  } = usePersistenceEngine<AdminPreferences>({
    key: 'sapidite.admin.preferences',
    storageType: 'localStorage',
    defaultValue: defaultPreferences,
    ttl: 30 * 24 * 60 * 60 * 1000, // 30 jours
  });

  const updateOrderFilters = (filters: OrderFiltersState) => {
    const updated = { ...preferences, orderFilters: filters };
    savePreferences(updated);
  };

  const updatePagination = (pagination: { currentPage: number; itemsPerPage: number }) => {
    const updated = { ...preferences, ordersPagination: pagination };
    savePreferences(updated);
  };

  const updateActiveOrderTab = (tab: 'active' | 'completed') => {
    const updated = { ...preferences, activeOrderTab: tab };
    savePreferences(updated);
  };

  const updateLastVisitedTab = (tab: string) => {
    const updated = { ...preferences, lastVisitedTab: tab };
    savePreferences(updated);
  };

  const updateDashboardSettings = (settings: Partial<AdminPreferences['dashboardSettings']>) => {
    const updated = { 
      ...preferences, 
      dashboardSettings: { ...preferences.dashboardSettings, ...settings }
    };
    savePreferences(updated);
  };

  return {
    preferences,
    isLoading,
    error,
    updateOrderFilters,
    updatePagination,
    updateActiveOrderTab,
    updateLastVisitedTab,
    updateDashboardSettings,
    clearPreferences
  };
}
