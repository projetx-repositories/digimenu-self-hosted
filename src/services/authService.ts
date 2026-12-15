import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/utils/logger";

const LEGACY_DIAGNOSTIC_STORAGE_KEY = 'sapidite_anonymous_session';

class AuthService {
  async ensureAnonymousSession(): Promise<string> {
    try {
      // Purge any legacy plaintext JWT copy from previous versions
      try {
        localStorage.removeItem(LEGACY_DIAGNOSTIC_STORAGE_KEY);
      } catch {
        // Ignore storage errors in restricted contexts
      }

      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError) {
        logger.warn("Session error", { message: sessionError.message });
      }

      // Si c'est une session d'admin (avec email), ne pas la remplacer par une session anonyme
      if (session?.user && session.user.email && !session.user.is_anonymous) {
        logger.info("Session admin détectée, conservation de la session");
        return session.user.id;
      }

      if (session?.user && session.user.is_anonymous) {
        return session.user.id;
      }

      const { data, error } = await supabase.auth.signInAnonymously();

      if (error) {
        throw new Error(`Erreur d'authentification: ${error.message}`);
      }

      if (data.user) {
        return data.user.id;
      }

      throw new Error("Impossible de créer une session utilisateur");
    } catch (error) {
      logger.error("Auth error", { error });
      throw error;
    }
  }

  async signOut(): Promise<void> {
    try {
      await supabase.auth.signOut();
      localStorage.removeItem(LEGACY_DIAGNOSTIC_STORAGE_KEY);
    } catch (error) {
      logger.error("Sign out error", { error });
    }
  }

  async getCurrentUserId(): Promise<string | null> {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.user?.id || null;
  }

  async isAdminUser(): Promise<boolean> {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session?.user || session.user.is_anonymous || !session.user.email) {
      return false;
    }

    try {
      const { data, error } = await supabase.rpc('is_admin_user');
      return !error && Boolean(data);
    } catch (error) {
      logger.error("Erreur vérification admin", { error });
      return false;
    }
  }
}

export const authService = new AuthService();
