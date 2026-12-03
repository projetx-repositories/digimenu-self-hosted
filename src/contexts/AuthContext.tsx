import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { InactivityWarning } from '@/components/auth/InactivityWarning';
import { useActivityTracker } from '@/hooks/useActivityTracker';
import { supabase } from '@/integrations/supabase/client';
import type { Restaurant } from '@/types/restaurant';
import { logger } from '@/utils/logger';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  loading: boolean;
  isAdmin: boolean;
  isAdminLoading: boolean;
  restaurant: Restaurant | null;
  restaurantId: string | null;
  refreshRestaurant: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  enableAdminSecurity: () => void;
  disableAdminSecurity: () => void;
}

interface AdminStateResult {
  isAdmin: boolean;
  isCurrent: boolean;
}

interface RpcError {
  message: string;
}

type GetMyRestaurantRpc = (functionName: 'get_my_restaurant') => PromiseLike<{
  data: Restaurant | null;
  error: RpcError | null;
}>;

const getMyRestaurantRpc = supabase.rpc.bind(supabase) as unknown as GetMyRestaurantRpc;
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAdminLoading, setIsAdminLoading] = useState(true);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [isAdminSecurityEnabled, setIsAdminSecurityEnabled] = useState(false);
  const [showInactivityWarning, setShowInactivityWarning] = useState(false);
  const sessionSyncId = useRef(0);
  const verifiedAdminUserId = useRef<string | null>(null);

  const invalidateSessionSync = useCallback(() => {
    sessionSyncId.current += 1;
  }, []);

  const fetchUserRestaurant = useCallback(async (userId: string): Promise<Restaurant | null> => {
    try {
      const { data, error } = await getMyRestaurantRpc('get_my_restaurant');

      if (error) {
        logger.error('Erreur chargement restaurant utilisateur', { error, userId });
        return null;
      }

      return data;
    } catch (error) {
      logger.error('Exception chargement restaurant', { error, userId });
      return null;
    }
  }, []);

  const resolveAdminStatus = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.user || activeSession.user.is_anonymous || !activeSession.user.email) {
      return { isAdmin: false, restaurant: null };
    }

    const nextRestaurant = await fetchUserRestaurant(activeSession.user.id);
    return { isAdmin: Boolean(nextRestaurant), restaurant: nextRestaurant };
  }, [fetchUserRestaurant]);

  const syncAdminState = useCallback(async (
    activeSession: Session | null,
  ): Promise<AdminStateResult> => {
    const currentSyncId = ++sessionSyncId.current;
    setSession(activeSession);
    setUser(activeSession?.user ?? null);

    if (!activeSession?.user || activeSession.user.is_anonymous || !activeSession.user.email) {
      verifiedAdminUserId.current = null;
      setIsAdmin(false);
      setRestaurant(null);
      setIsAdminLoading(false);
      setIsLoading(false);
      return { isAdmin: false, isCurrent: true };
    }

    // Do not retain a previous account's authorization while a different
    // authenticated user is being checked.
    if (verifiedAdminUserId.current && verifiedAdminUserId.current !== activeSession.user.id) {
      setIsAdmin(false);
      setRestaurant(null);
    }

    setIsAdminLoading(true);
    const nextState = await resolveAdminStatus(activeSession);

    if (currentSyncId !== sessionSyncId.current) {
      return { isAdmin: false, isCurrent: false };
    }

    setIsAdmin(nextState.isAdmin);
    setRestaurant(nextState.restaurant);
    verifiedAdminUserId.current = nextState.isAdmin ? activeSession.user.id : null;
    setIsAdminLoading(false);
    setIsLoading(false);
    return { isAdmin: nextState.isAdmin, isCurrent: true };
  }, [resolveAdminStatus]);

  const refreshRestaurant = useCallback(async () => {
    if (!user || user.is_anonymous || !user.email) {
      setRestaurant(null);
      setIsAdmin(false);
      return;
    }

    const currentSyncId = sessionSyncId.current;
    const nextRestaurant = await fetchUserRestaurant(user.id);

    if (currentSyncId !== sessionSyncId.current) return;

    setRestaurant(nextRestaurant);
    setIsAdmin(Boolean(nextRestaurant));
  }, [fetchUserRestaurant, user]);

  const signOut = useCallback(async () => {
    invalidateSessionSync();
    setUser(null);
    setSession(null);
    setIsLoading(false);
    setIsAdmin(false);
    setRestaurant(null);
    verifiedAdminUserId.current = null;
    setIsAdminLoading(false);
    setIsAdminSecurityEnabled(false);
    setShowInactivityWarning(false);

    const { error } = await supabase.auth.signOut();
    if (error) {
      logger.error('Erreur pendant la deconnexion', { error });
    }
  }, [invalidateSessionSync]);

  const handleInactivityWarning = useCallback(() => {
    setShowInactivityWarning(true);
  }, []);

  const handleInactivityTimeout = useCallback(() => {
    logger.warn("Deconnexion automatique due a l'inactivite");
    void signOut();
  }, [signOut]);

  const { stopTracking, startTracking, resetTimer } = useActivityTracker({
    onInactive: handleInactivityTimeout,
    timeoutDuration: 30 * 60 * 1000,
    warningDuration: 60 * 1000,
    onWarning: handleInactivityWarning,
  });

  const enableAdminSecurity = useCallback(() => {
    setIsAdminSecurityEnabled(true);
  }, []);

  const disableAdminSecurity = useCallback(() => {
    setIsAdminSecurityEnabled(false);
    setShowInactivityWarning(false);
    stopTracking();
  }, [stopTracking]);

  const handleContinueSession = useCallback(() => {
    setShowInactivityWarning(false);
    resetTimer();
  }, [resetTimer]);

  const handleLogoutFromWarning = useCallback(() => {
    setShowInactivityWarning(false);
    void signOut();
  }, [signOut]);

  useEffect(() => {
    if (isAdminSecurityEnabled) {
      startTracking();
      return;
    }

    stopTracking();
    setShowInactivityWarning(false);
  }, [isAdminSecurityEnabled, startTracking, stopTracking]);

  useEffect(() => {
    let isDisposed = false;
    let authEventReceived = false;

    const applySession = async (nextSession: Session | null) => {
      const result = await syncAdminState(nextSession);

      if (!isDisposed && result.isCurrent && (!nextSession || !result.isAdmin)) {
        disableAdminSecurity();
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        authEventReceived = true;
        void applySession(nextSession);
      },
    );

    const initializeSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (!isDisposed && !authEventReceived) {
          await applySession(data.session);
        }
      } catch (error) {
        logger.error("Erreur d'initialisation de la session", { error });
        if (!isDisposed && !authEventReceived) {
          await applySession(null);
        }
      }
    };

    void initializeSession();

    return () => {
      isDisposed = true;
      invalidateSessionSync();
      subscription.unsubscribe();
    };
  }, [disableAdminSecurity, invalidateSessionSync, syncAdminState]);

  const signIn = useCallback(async (email: string, password: string) => {
    setIsAdminLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setIsAdminLoading(false);
      throw error;
    }

    const result = await syncAdminState(data.session ?? null);

    if (!result.isCurrent) {
      throw new Error('La session a change pendant la connexion');
    }

    if (!result.isAdmin) {
      await signOut();
      throw new Error('Acces administrateur refuse : aucun etablissement associe');
    }
  }, [signOut, syncAdminState]);

  const contextValue = useMemo<AuthContextType>(() => ({
    user,
    session,
    isLoading,
    loading: isLoading,
    isAdmin,
    isAdminLoading,
    restaurant,
    restaurantId: restaurant?.id ?? null,
    refreshRestaurant,
    signIn,
    signOut,
    enableAdminSecurity,
    disableAdminSecurity,
  }), [
    disableAdminSecurity,
    enableAdminSecurity,
    isAdmin,
    isAdminLoading,
    isLoading,
    refreshRestaurant,
    restaurant,
    session,
    signIn,
    signOut,
    user,
  ]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
      <InactivityWarning
        isOpen={isAdminSecurityEnabled && showInactivityWarning}
        onContinue={handleContinueSession}
        onLogout={handleLogoutFromWarning}
        countdown={60}
      />
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit etre utilise dans un AuthProvider');
  }

  return context;
};
