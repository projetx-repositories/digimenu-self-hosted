import SettingsTab from "@/components/admin/SettingsTab";
import PageLayout from "@/components/layouts/PageLayout";
import { Settings } from "lucide-react";

const SettingsPage = () => {
    return (
      <PageLayout
        title="Paramètres"
        description="Configurez les modes de commande et les informations de votre restaurant"
        icon={Settings}
      >
        <SettingsTab />
      </PageLayout>
    );
}

export default SettingsPage;
