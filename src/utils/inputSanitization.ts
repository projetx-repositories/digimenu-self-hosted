
/**
 * Input sanitization utilities for security
 */

export function sanitizeInput(input: string): string {
  if (!input) return '';
  
  return input
    .trim()
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/[<>&"'`]/g, '') // Remove dangerous characters
    .replace(/(javascript:|data:|vbscript:)/gi, '') // Remove script protocols
    .substring(0, 500); // Limit length
}

export function sanitizeFormData<T extends Record<string, unknown>>(data: T): T {
  const sanitized = { ...data };
  
  for (const key in sanitized) {
    if (typeof sanitized[key] === 'string') {
      sanitized[key] = sanitizeInput(sanitized[key] as string) as T[Extract<keyof T, string>];
    }
  }
  
  return sanitized;
}

export function validateAndSanitizeOrderData(orderData: {
  name: string;
  phone: string;
  address?: string;
  notes?: string;
}): {
  name: string;
  phone: string;
  address: string;
  notes: string;
} {
  return {
    name: sanitizeInput(orderData.name),
    phone: sanitizeInput(orderData.phone),
    address: sanitizeInput(orderData.address || ''),
    notes: sanitizeInput(orderData.notes || ''),
  };
}
