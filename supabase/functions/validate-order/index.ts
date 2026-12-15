import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.0"

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") || "*";

const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface OrderValidationRequest {
  phone: string;
  name: string;
  address?: string;
  notes?: string;
  delivery_method: string;
}

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const supabaseAdmin =
  supabaseUrl && supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey)
    : null;

function validateInternationalPhone(phone: string): boolean {
  const cleanPhone = phone.trim();
  const customRegex = Deno.env.get("PHONE_VALIDATION_REGEX");
  if (customRegex) {
    try {
      return new RegExp(customRegex).test(cleanPhone);
    } catch {
      // Fallback to E.164 if regex env is malformed
    }
  }
  return /^\+[1-9]\d{7,14}$/.test(cleanPhone);
}

async function isRequestWithinRateLimit(identifier: string): Promise<boolean> {
  if (!supabaseAdmin) {
    console.warn("[Security] Supabase admin client unavailable, skipping server-side rate limit");
    return true;
  }

  const { data, error } = await supabaseAdmin.rpc("check_rate_limit", {
    identifier,
    max_attempts: 10,
    window_minutes: 15,
  });

  if (error) {
    console.error("[Security] Failed to check rate limit:", error);
    // Fail-open pour éviter un blocage total si la DB est momentanément indisponible.
    return true;
  }

  return Boolean(data);
}

function sanitizeInput(input: string): string {
  if (!input) return '';
  
  return input
    .trim()
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/[<>&"'`]/g, '') // Remove dangerous characters
    .replace(/(javascript:|data:|vbscript:)/gi, '') // Remove script protocols
    .substring(0, 500); // Limit length
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { 
        status: 405, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }

  try {
    const body: OrderValidationRequest = await req.json();
    
    // Rate limiting côté serveur via RPC.
    const userAgent = req.headers.get('user-agent') || '';
    const clientIP = req.headers.get('x-forwarded-for') || 'unknown';
    const rateLimitIdentifier = `${clientIP}:${userAgent.slice(0, 32)}`;
    
    console.log(`[Security] Order validation request from ${clientIP}`);

    const allowed = await isRequestWithinRateLimit(rateLimitIdentifier);
    if (!allowed) {
      return new Response(
        JSON.stringify({
          valid: false,
          error: "Trop de tentatives. Veuillez réessayer dans quelques minutes.",
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    
    // Input sanitization
    const sanitizedData = {
      phone: sanitizeInput(body.phone),
      name: sanitizeInput(body.name),
      address: body.address ? sanitizeInput(body.address) : '',
      notes: body.notes ? sanitizeInput(body.notes) : '',
      delivery_method: sanitizeInput(body.delivery_method)
    };
    
    // Validation checks
    const errors: string[] = [];
    
    // Phone validation (E.164 international format or custom regex)
    if (!validateInternationalPhone(sanitizedData.phone)) {
      errors.push('Format de numéro de téléphone international invalide (ex: +242061234567)');
      console.warn(`[Security] Invalid phone format: ${sanitizedData.phone.substring(0, 5)}XXX`);
    }
    
    // Name validation
    if (!sanitizedData.name || sanitizedData.name.length < 2) {
      errors.push('Le nom doit contenir au moins 2 caractères');
    }
    
    // Delivery method validation
    const validDeliveryMethods = ['pickup', 'delivery', 'dine_in'];
    if (!validDeliveryMethods.includes(sanitizedData.delivery_method)) {
      errors.push('Mode de livraison invalide');
    }
    
    if (errors.length > 0) {
      return new Response(
        JSON.stringify({ 
          valid: false, 
          errors,
          sanitized_data: sanitizedData
        }),
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }
    
    return new Response(
      JSON.stringify({ 
        valid: true, 
        sanitized_data: sanitizedData,
        message: 'Validation réussie'
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
    
  } catch (error) {
    console.error('[Security] Order validation error:', error);
    
    return new Response(
      JSON.stringify({ 
        error: 'Erreur de validation. Veuillez réessayer.',
        valid: false
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
})
