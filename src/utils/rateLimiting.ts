
/**
 * Client-side rate limiting utilities
 */

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

class RateLimiter {
  private storage: Map<string, RateLimitEntry> = new Map();
  
  checkLimit(
    key: string, 
    maxAttempts: number = 5, 
    windowMinutes: number = 15
  ): boolean {
    const now = Date.now();
    const windowMs = windowMinutes * 60 * 1000;
    
    const existing = this.storage.get(key);
    
    if (!existing || now > existing.resetTime) {
      this.storage.set(key, { count: 1, resetTime: now + windowMs });
      return true;
    }
    
    if (existing.count >= maxAttempts) {
      return false;
    }
    
    existing.count++;
    return true;
  }
  
  getRemainingTime(key: string): number {
    const existing = this.storage.get(key);
    if (!existing) return 0;
    
    const now = Date.now();
    return Math.max(0, existing.resetTime - now);
  }
  
  reset(key: string): void {
    this.storage.delete(key);
  }
}

export const rateLimiter = new RateLimiter();

export function checkFormSubmissionLimit(formType: string): {
  allowed: boolean;
  remainingTimeMs?: number;
} {
  const key = `form_${formType}`;
  const allowed = rateLimiter.checkLimit(key, 3, 5); // 3 attempts per 5 minutes
  
  if (!allowed) {
    return {
      allowed: false,
      remainingTimeMs: rateLimiter.getRemainingTime(key)
    };
  }
  
  return { allowed: true };
}
