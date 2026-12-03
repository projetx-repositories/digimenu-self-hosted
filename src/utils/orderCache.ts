
import { Order } from "@/types/order";
import { logger } from "@/utils/logger";

// Cache amélioré pour les requêtes fréquentes avec TTL et versioning
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  version: string;
}

let ordersCache: CacheEntry<Order[]> | null = null;
const clientOrdersCache: Map<string, CacheEntry<Order[]>> = new Map();

const CACHE_TTL = 30000; // 30 secondes
const CACHE_VERSION = '1.0';

export const orderCacheUtils = {
  // Getters pour les caches
  getOrdersCache: () => ordersCache,
  getClientOrdersCache: () => clientOrdersCache,
  getCacheTTL: () => CACHE_TTL,

  // Setters pour les caches avec versioning
  setOrdersCache: (data: Order[]) => {
    ordersCache = {
      data,
      timestamp: Date.now(),
      version: CACHE_VERSION
    };
    logger.debug("Orders cache mis à jour", { count: data.length });
  },

  setClientOrdersCache: (clientId: string, data: Order[]) => {
    clientOrdersCache.set(clientId, {
      data,
      timestamp: Date.now(),
      version: CACHE_VERSION
    });
    logger.debug("Cache client mis à jour", { clientId, count: data.length });
  },

  // Vérification de validité du cache améliorée
  isCacheValid: (entry: CacheEntry<unknown> | null | undefined) => {
    if (!entry) return false;
    
    const isVersionValid = entry.version === CACHE_VERSION;
    const isNotExpired = Date.now() - entry.timestamp < CACHE_TTL;
    
    return isVersionValid && isNotExpired;
  },

  // Invalidation des caches avec logging
  invalidateOrdersCache: () => {
    logger.info("Invalidation du cache des commandes");
    ordersCache = null;
    clientOrdersCache.clear();
  },

  // Invalidation sélective pour un client
  invalidateClientCache: (clientId: string) => {
    logger.info("Invalidation du cache client", { clientId });
    clientOrdersCache.delete(clientId);
  },

  // Vérification du cache pour un client spécifique avec validation
  getValidClientCache: (clientId: string) => {
    const cached = clientOrdersCache.get(clientId);
    if (orderCacheUtils.isCacheValid(cached)) {
      logger.debug("Cache client trouvé et valide", { clientId });
      return cached!.data;
    }
    logger.debug("Cache client manquant ou expiré", { clientId });
    return null;
  },

  // Vérification du cache global avec validation
  getValidOrdersCache: () => {
    if (orderCacheUtils.isCacheValid(ordersCache)) {
      logger.debug("Cache global des commandes trouvé et valide");
      return ordersCache!.data;
    }
    logger.debug("Cache global des commandes manquant ou expiré");
    return null;
  },

  // Statistiques du cache
  getCacheStats: () => {
    return {
      ordersCache: {
        exists: !!ordersCache,
        valid: orderCacheUtils.isCacheValid(ordersCache),
        itemCount: ordersCache?.data?.length || 0,
        age: ordersCache ? Date.now() - ordersCache.timestamp : 0
      },
      clientCaches: {
        count: clientOrdersCache.size,
        validCount: Array.from(clientOrdersCache.values()).filter(cache => 
          orderCacheUtils.isCacheValid(cache)
        ).length
      }
    };
  },

  // Nettoyage automatique des caches expirés
  cleanExpiredCaches: () => {
    let cleaned = 0;
    
    // Nettoyer le cache global s'il est expiré
    if (ordersCache && !orderCacheUtils.isCacheValid(ordersCache)) {
      ordersCache = null;
      cleaned++;
    }
    
    // Nettoyer les caches clients expirés
    for (const [clientId, cache] of clientOrdersCache.entries()) {
      if (!orderCacheUtils.isCacheValid(cache)) {
        clientOrdersCache.delete(clientId);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      logger.info("Caches expirés nettoyés", { cleaned });
    }
    
    return cleaned;
  }
};

// Nettoyage automatique toutes les minutes
setInterval(() => {
  orderCacheUtils.cleanExpiredCaches();
}, 60000);
