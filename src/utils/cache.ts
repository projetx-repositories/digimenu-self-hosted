
import { logger } from './logger';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
  version: string;
}

class IntelligentCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private readonly version = '1.0.0';
  private readonly maxSize = 100;

  set<T>(key: string, data: T, ttlMs: number = 300000): void {
    try {
      // Nettoyer le cache si il est plein
      if (this.cache.size >= this.maxSize) {
        this.cleanup();
      }

      const entry: CacheEntry<T> = {
        data,
        timestamp: Date.now(),
        ttl: ttlMs,
        version: this.version
      };

      this.cache.set(key, entry);
      logger.debug(`Cache set: ${key}`, { ttl: ttlMs });
    } catch (error) {
      logger.error('Cache set error', { key, error });
    }
  }

  get(key: string): unknown {
    try {
      const entry = this.cache.get(key);
      
      if (!entry) {
        logger.debug(`Cache miss: ${key}`);
        return null;
      }

      // Vérifier la version
      if (entry.version !== this.version) {
        logger.debug(`Cache version mismatch: ${key}`);
        this.cache.delete(key);
        return null;
      }

      // Vérifier l'expiration
      if (Date.now() - entry.timestamp > entry.ttl) {
        logger.debug(`Cache expired: ${key}`);
        this.cache.delete(key);
        return null;
      }

      logger.debug(`Cache hit: ${key}`);
      return entry.data;
    } catch (error) {
      logger.error('Cache get error', { key, error });
      return null;
    }
  }

  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    
    if (entry.version !== this.version || Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return false;
    }
    
    return true;
  }

  delete(key: string): boolean {
    const deleted = this.cache.delete(key);
    if (deleted) {
      logger.debug(`Cache deleted: ${key}`);
    }
    return deleted;
  }

  clear(): void {
    const size = this.cache.size;
    this.cache.clear();
    logger.info(`Cache cleared: ${size} entries removed`);
  }

  private cleanup(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.version !== this.version || now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
        cleaned++;
      }
    }

    // Si encore trop d'entrées, supprimer les plus anciennes
    if (this.cache.size >= this.maxSize) {
      const entries = Array.from(this.cache.entries())
        .sort(([, a], [, b]) => a.timestamp - b.timestamp);
      
      const toRemove = entries.slice(0, Math.floor(this.maxSize * 0.2));
      toRemove.forEach(([key]) => this.cache.delete(key));
      cleaned += toRemove.length;
    }

    if (cleaned > 0) {
      logger.info(`Cache cleanup: ${cleaned} entries removed`);
    }
  }

  getStats() {
    const now = Date.now();
    const entries = Array.from(this.cache.values());
    
    return {
      total: this.cache.size,
      valid: entries.filter(entry => 
        entry.version === this.version && 
        now - entry.timestamp <= entry.ttl
      ).length,
      expired: entries.filter(entry => 
        now - entry.timestamp > entry.ttl
      ).length,
      versionMismatch: entries.filter(entry => 
        entry.version !== this.version
      ).length
    };
  }

  // Méthodes spécialisées pour les données communes
  setOrders(orders: unknown[], clientId?: string) {
    const key = clientId ? `orders_${clientId}` : 'orders_all';
    this.set(key, orders, 30000); // 30 secondes pour les commandes
  }

  getOrders(clientId?: string) {
    const key = clientId ? `orders_${clientId}` : 'orders_all';
    return this.get(key);
  }

  setMenuItems(items: unknown[]) {
    this.set('menu_items', items, 300000); // 5 minutes pour le menu
  }

  getMenuItems() {
    return this.get('menu_items');
  }

  setCategories(categories: unknown[]) {
    this.set('categories', categories, 600000); // 10 minutes pour les catégories
  }

  getCategories() {
    return this.get('categories');
  }

  invalidateOrders() {
    this.delete('orders_all');
    // Invalider tous les caches d'orders clients
    for (const key of this.cache.keys()) {
      if (key.startsWith('orders_')) {
        this.delete(key);
      }
    }
  }
}

export const intelligentCache = new IntelligentCache();

// Auto-nettoyage périodique
setInterval(() => {
  const stats = intelligentCache.getStats();
  if (stats.expired > 0 || stats.versionMismatch > 0) {
    intelligentCache.getStats(); // Déclenche le nettoyage
  }
}, 60000); // Chaque minute
