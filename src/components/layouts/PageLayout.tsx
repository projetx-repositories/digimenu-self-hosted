import React from "react";
import { LucideIcon } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";

interface PageLayoutProps {
  /** Titre principal de la page */
  title: string;
  /** Description/sous-titre de la page */
  description?: string;
  /** Icône affichée à côté du titre */
  icon?: LucideIcon;
  /** Bouton d'action principal (optionnel) */
  action?: React.ReactNode;
  /** Outils secondaires affichés sous le titre */
  toolbar?: React.ReactNode;
  /** Contenu de la page */
  children: React.ReactNode;
}

/**
 * Layout unifié pour toutes les pages admin
 * Fournit une structure cohérente avec en-tête et zone de contenu
 */
const PageLayout: React.FC<PageLayoutProps> = ({
  title,
  description,
  icon: Icon,
  action,
  toolbar,
  children,
}) => {
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={title}
        description={description}
        icon={Icon}
        action={action}
        toolbar={toolbar}
      />

      {/* Contenu de la page */}
      <div>{children}</div>
    </div>
  );
};

export default PageLayout;

