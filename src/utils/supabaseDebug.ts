
import { logger } from './logger';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { env } from '@/config/env';

export function debugSupabaseConfig() {
  const config = {
    url: env.supabase.url,
    publishableKey: env.supabase.publishableKey,
    keySource: env.supabase.keySource,
    mode: env.mode,
    dev: env.isDev,
    prod: env.isProd
  };

  logger.info('Supabase configuration debug', {
    hasUrl: !!config.url,
    hasPublishableKey: !!config.publishableKey,
    keySource: config.keySource,
    mode: config.mode
  });

  // Vérifier si les variables sont bien définies
  if (!config.url || !config.publishableKey) {
    logger.error('Supabase configuration incomplete', {
      missingUrl: !config.url,
      missingPublishableKey: !config.publishableKey
    });
    return false;
  }

  return true;
}

export async function testSupabaseConnection(supabase: SupabaseClient<Database>) {
  try {
    const { error } = await supabase.from('menu_items').select('id', { count: 'exact', head: true });
    if (error) throw error;
    logger.info('Supabase connection test successful');
    return true;
  } catch (error) {
    logger.error('Supabase connection test failed', { error });
    return false;
  }
}
