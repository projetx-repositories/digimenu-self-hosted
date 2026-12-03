
import { useAdminPreferences } from './useAdminPreferences';
import { useEnhancedDataCache } from './useEnhancedDataCache';
import { orderCacheUtils } from '@/utils/orderCache';
import { Order } from '@/types/order';
import { MenuItem } from '@/components/menu/MenuItemCard';
import { useCallback } from 'react';
import { logger } from '@/utils/logger';

export function useAdminPersistence() {
  const {
    preferences,
    updateOrderFilters,
    updatePagination,
    updateActiveOrderTab,
    updateLastVisitedTab,
    updateDashboardSettings,
    clearPreferences
  } = useAdminPreferences();

  // Cache pour les commandes
  const ordersCache = useEnhancedDataCache<Order[]>({
    key: 'orders',
    ttl: 30000, // 30 secondes
    version: '1.0'
  });

  // Cache pour les éléments du menu
  const menuCache = useEnhancedDataCache<MenuItem[]>({
    key: 'menu-items',
    ttl: 5 * 60 * 1000, // 5 minutes
    version: '1.0'
  });

  // Cache pour les catégories
  const categoriesCache = useEnhancedDataCache<unknown[]>({
    key: 'categories',
    ttl: 10 * 60 * 1000, // 10 minutes
    version: '1.0'
  });

  // Cache pour les variants
  const variantsCache = useEnhancedDataCache<unknown[]>({
    key: 'variants',
    ttl: 10 * 60 * 1000, // 10 minutes
    version: '1.0'
  });

  // Fonction pour invalider tous les caches
  const invalidateAllCaches = useCallback(() => {
    logger.info("Invalidation de tous les caches admin");
    ordersCache.invalidateCache();
    menuCache.invalidateCache();
    categoriesCache.invalidateCache();
    variantsCache.invalidateCache();
    orderCacheUtils.invalidateOrdersCache();
  }, [ordersCache, menuCache, categoriesCache, variantsCache]);

  // Fonction pour obtenir les statistiques de persistance
  const getPersistenceStats = useCallback(() => {
    const orderStats = orderCacheUtils.getCacheStats();
    
    return {
      preferences: {
        loaded: !!preferences,
        lastVisitedTab: preferences.lastVisitedTab,
        hasCustomFilters: JSON.stringify(preferences.orderFilters) !== JSON.stringify({
          search: "",
          status: "all",
          deliveryMethod: "all",
          dateFrom: undefined,
          dateTo: undefined,
          minAmount: "",
          maxAmount: "",
        })
      },
      caches: {
        orders: {
          valid: ordersCache.isCacheValid,
          refreshing: ordersCache.isRefreshing
        },
        menu: {
          valid: menuCache.isCacheValid,
          refreshing: menuCache.isRefreshing
        },
        categories: {
          valid: categoriesCache.isCacheValid,
          refreshing: categoriesCache.isRefreshing
        },
        variants: {
          valid: variantsCache.isCacheValid,
          refreshing: variantsCache.isRefreshing
        },
        orderUtils: orderStats
      }
    };
  }, [preferences, ordersCache, menuCache, categoriesCache, variantsCache]);

  // Fonction pour réinitialiser toute la persistance
  const resetAllPersistence = useCallback(() => {
    logger.info("Réinitialisation complète de la persistance admin");
    clearPreferences();
    invalidateAllCaches();
    
    // Nettoyer aussi le localStorage des données de cache
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('cache.') || key.startsWith('form.draft.'))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  }, [clearPreferences, invalidateAllCaches]);

  return {
    // Préférences
    preferences,
    updateOrderFilters,
    updatePagination,
    updateActiveOrderTab,
    updateLastVisitedTab,
    updateDashboardSettings,
    
    // Caches
    ordersCache,
    menuCache,
    categoriesCache,
    variantsCache,
    
    // Utilitaires
    invalidateAllCaches,
    getPersistenceStats,
    resetAllPersistence
  };
}
