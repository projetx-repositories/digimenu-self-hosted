import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useTenant } from "@/contexts/TenantContext";
import { buildPublicRestaurantUrl, classifyHost } from "@/config/hostRouting";

const DEFAULT_DESCRIPTION = "Présentez votre carte en ligne et par QR code avec DigiMenu. Gérez vos plats et découvrez les options de commande pour restaurants.";

function getPageLabel(pathname: string): string | null {
  if (pathname === "/") return "Menu digital et QR code restaurant";
  if (pathname.startsWith("/admin/dashboard")) return "Tableau de bord";
  if (pathname.startsWith("/admin/orders")) return "Commandes";
  if (pathname.startsWith("/admin/menu")) return "Carte";
  if (pathname.startsWith("/admin/tables")) return "Tables";
  if (pathname.startsWith("/admin/personnalisation")) return "Personnalisation";
  if (pathname.startsWith("/admin/settings/perimetre")) return "Périmètre du restaurant";
  if (pathname.startsWith("/admin/settings")) return "Paramètres";
  if (pathname.startsWith("/admin/signup")) return "Créer un compte";
  if (pathname.startsWith("/admin")) return "Administration";
  if (pathname.endsWith("/contact")) return "Contact";
  if (pathname.includes("/tracking/") || pathname.endsWith("/suivi")) return "Suivi de commande";
  if (pathname.endsWith("/commander") || /^\/r\/[^/]+\/?$/.test(pathname)) return "Commander";
  return null;
}

function setMetaContent(attribute: "name" | "property", key: string, content: string) {
  let element = document.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

const DocumentMetadata = () => {
  const { pathname } = useLocation();
  const { restaurant, isLoading } = useTenant();

  useEffect(() => {
    const pageLabel = getPageLabel(pathname);
    const isAdmin = pathname.startsWith("/admin");
    const host = classifyHost();
    const publicRoute = /^\/(?:r\/[^/]+\/)?(commander|contact)\/?$/.exec(pathname);
    // Preserve the public HTML metadata while the same restaurant is loading.
    if (publicRoute && isLoading && document.querySelector<HTMLScriptElement>("script[data-seo-path]")?.dataset.seoPath === pathname) return;
    const isLanding = pathname === "/" && host.allowSaasLanding;
    const isPublicPage = isLanding || Boolean(publicRoute && restaurant?.is_published);
    const canonicalUrl = publicRoute && restaurant
      ? buildPublicRestaurantUrl(restaurant, publicRoute[1])
      : `${window.location.origin}${pathname}`;
    const renderedForThisPage = document.querySelector<HTMLScriptElement>("script[data-seo-path]")?.dataset.seoPath === pathname;
    for (const node of document.querySelectorAll<HTMLScriptElement>("script[data-seo-path]")) {
      if (!isPublicPage || node.dataset.seoPath !== pathname) node.remove();
    }
    const title = restaurant?.name && !isAdmin
      ? `${pageLabel ? `${pageLabel} — ` : ""}${restaurant.name} | DigiMenu`
      : `${pageLabel ? `${pageLabel} | ` : ""}DigiMenu`;
    const description = restaurant && publicRoute
      ? (publicRoute[1] === "contact"
        ? `Coordonnées et informations de contact de ${restaurant.name}.`
        : restaurant.description?.trim() || `Découvrez la carte et commandez chez ${restaurant.name}.`)
      : DEFAULT_DESCRIPTION;
    const suppliedImage = isLanding
      ? `${window.location.origin}/images/landing/express-red.jpg`
      : publicRoute && restaurant
        ? restaurant.cover_image_url || restaurant.logo_url || ""
        : "";
    const validImage = (value: string) => {
      try { return new URL(value).protocol === "https:" ? value : ""; } catch { return ""; }
    };
    const image = validImage(suppliedImage) || (renderedForThisPage ? document.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content || "" : "");

    document.title = title;
    setMetaContent("name", "description", description);
    setMetaContent("property", "og:title", title);
    setMetaContent("property", "og:description", description);
    setMetaContent("name", "twitter:title", title);
    setMetaContent("name", "twitter:description", description);
    if (image && isPublicPage) {
      setMetaContent("property", "og:image", image);
      setMetaContent("name", "twitter:image", image);
    } else {
      document.querySelector('meta[property="og:image"]')?.remove();
      document.querySelector('meta[name="twitter:image"]')?.remove();
    }
    setMetaContent("name", "robots", isPublicPage ? "index, follow" : "noindex, nofollow");
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (isPublicPage) {
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        document.head.appendChild(canonical);
      }
      canonical.href = canonicalUrl;
      setMetaContent("property", "og:url", canonicalUrl);
    } else {
      canonical?.remove();
      document.querySelector('meta[property="og:url"]')?.remove();
    }
  }, [pathname, restaurant, isLoading]);

  return null;
};

export default DocumentMetadata;
