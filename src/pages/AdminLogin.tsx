import React, { useEffect, useState } from "react";
import { useNavigate, Navigate, Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth } from "@/contexts/AuthContext";
import AdminAuthShell from "@/components/layouts/AdminAuthShell";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Lock, Mail, Eye, EyeOff } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { adminLoginSchema } from "@/schemas/forms";
import { logger } from "@/utils/logger";
import { env } from "@/config/env";

type FormValues = z.infer<typeof adminLoginSchema>;
const AdminLogin = () => {
  const {
    signIn,
    user,
    session,
    isLoading: isAuthLoading,
    isAdmin,
    isAdminLoading,
    signOut,
  } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const loginForm = useForm<FormValues>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: {
      email: "",
      password: ""
    }
  });

  const handleLogin = async (values: FormValues) => {
    try {
      setIsLoading(true);
      await signIn(values.email, values.password);
      toast({
        title: "Connexion réussie",
        description: "Bienvenue dans l'interface d'administration.",
        variant: "default"
      });

      // Court délai avant redirection pour permettre l'affichage du toast
      setTimeout(() => {
        navigate("/admin/dashboard");
      }, 300);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Vérifiez vos identifiants et réessayez.";
      logger.error("Erreur de connexion admin", { error });
      toast({
        title: "Erreur de connexion",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!session || !user || user.is_anonymous || isAuthLoading || isAdminLoading || isAdmin) {
      return;
    }

    toast({
      title: "Accès refusé",
      description: "Ce compte ne dispose pas des droits administrateur.",
      variant: "destructive"
    });
    void signOut();
  }, [user, session, isAuthLoading, isAdminLoading, isAdmin, signOut]);

  const isAdminAuthenticated = !!(
    user &&
    session &&
    !user.is_anonymous &&
    user.email &&
    isAdmin
  );

  // Si un admin est déjà connecté, rediriger immédiatement
  if (isAdminAuthenticated) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return (
    <AdminAuthShell
      title="Espace administrateur"
      description="Entrez vos identifiants pour accéder au panneau d'administration."
      footer={
        env.deployment.publicSignupEnabled ? (
          <p className="text-center text-sm text-slate-600">
            Nouveau restaurant ?{" "}
            <Link to="/admin/signup" className="font-medium text-[#722F37] underline-offset-4 hover:underline">
              Créer mon compte restaurant
            </Link>
          </p>
        ) : undefined
      }
    >
      <Form {...loginForm}>
        <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-5">
          <div className="space-y-4">
            <FormField
              control={loginForm.control}
              name="email"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="flex items-center gap-2 text-sm font-medium text-slate-700">
                    <Mail className="h-4 w-4 text-[#8B6A16]" aria-hidden="true" />
                    Email
                  </FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="email"
                      className="h-12 rounded-lg border-slate-300 bg-white px-3 text-base text-slate-950 placeholder:text-slate-400 focus-visible:border-[#722F37] focus-visible:ring-[#722F37]/15 focus-visible:ring-offset-0"
                      placeholder="vous@restaurant.com"
                      type="email"
                      {...field}
                      disabled={isLoading || isAuthLoading}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={loginForm.control}
              name="password"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="flex items-center gap-2 text-sm font-medium text-slate-700">
                    <Lock className="h-4 w-4 text-[#8B6A16]" aria-hidden="true" />
                    Mot de passe
                  </FormLabel>
                  <div className="relative">
                    <FormControl>
                      <Input
                        autoComplete="current-password"
                        className="h-12 rounded-lg border-slate-300 bg-white px-3 pr-12 text-base text-slate-950 placeholder:text-slate-400 focus-visible:border-[#722F37] focus-visible:ring-[#722F37]/15 focus-visible:ring-offset-0"
                        placeholder="Votre mot de passe"
                        type={showPassword ? "text" : "password"}
                        {...field}
                        disabled={isLoading || isAuthLoading}
                      />
                    </FormControl>
                    <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={showPassword} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-slate-500 hover:text-[#722F37] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#722F37]/40">
                      {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <Button type="submit" className="h-12 w-full rounded-lg text-base font-medium" disabled={isLoading || isAuthLoading || isAdminLoading}>
            {isLoading || isAuthLoading || isAdminLoading ? "Connexion..." : "Se connecter"}
          </Button>
        </form>
      </Form>
    </AdminAuthShell>
  );
};
export default AdminLogin;
