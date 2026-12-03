import { Fragment, type CSSProperties, type ReactNode } from "react";
import type { Restaurant } from "@/types/restaurant";
import { parsePublishedPageConfig } from "./schema";
import type { PageAction, PageBlock } from "./types";
import BistroTemplate from "./templates/BistroTemplate";
import MinimalTemplate from "./templates/MinimalTemplate";
import QuickServiceTemplate from "./templates/QuickServiceTemplate";

interface PublicPageRendererProps {
  restaurant: Restaurant;
  config: unknown;
  renderMenu: () => ReactNode;
}

const actionHref = (action: PageAction): string | null => {
  if (action.type === "phone" && action.value) return `tel:${action.value}`;
  if (action.type === "whatsapp" && action.value) return `https://wa.me/${action.value.replace(/\D/g, "")}`;
  if (action.type === "directions" && action.value?.startsWith("https://")) return action.value;
  if (action.type === "scroll-menu") return "#menu";
  return null;
};

const blockClassName = "rounded-2xl border border-black/5 bg-white p-4 shadow-sm";

function renderBlock(
  block: PageBlock,
  restaurant: Restaurant,
  renderMenu: () => ReactNode,
): ReactNode {
  if (!block.enabled) return null;

  switch (block.kind) {
    case "hero":
      return <section data-testid="page-block-hero" className="space-y-2"><h1 className="text-3xl font-bold text-[var(--restaurant-secondary)]">{restaurant.name}</h1>{restaurant.description && <p>{restaurant.description}</p>}</section>;
    case "promotion":
      return <section data-testid="page-block-promotion" className={blockClassName}>{block.settings.title}</section>;
    case "restaurant-info":
      return <section data-testid="page-block-restaurant-info" className={blockClassName}><h2 className="font-semibold">À propos</h2><p className="text-sm">{restaurant.description || restaurant.address || "Informations du restaurant"}</p></section>;
    case "actions":
      return <section data-testid="page-block-actions" className={`${blockClassName} flex flex-wrap gap-2`}>{(block.settings.actions ?? []).map((action) => {
        const href = actionHref(action);
        return href ? <a key={action.id} href={href} className="rounded-md bg-[var(--restaurant-primary)] px-3 py-2 text-sm font-semibold text-white">{action.label}</a> : null;
      })}</section>;
    case "categories":
      return <section data-testid="page-block-categories" className={blockClassName}><h2 className="font-semibold">Catégories</h2></section>;
    case "featured-dishes":
      return <section data-testid="page-block-featured-dishes" className={blockClassName}><h2 className="font-semibold">Nos incontournables</h2><p className="text-sm">Une sélection de nos plats signature.</p></section>;
    case "menu":
      return <section id="menu" data-testid="page-block-menu">{renderMenu()}</section>;
    case "hours":
      return <section data-testid="page-block-hours" className={blockClassName}><h2 className="font-semibold">Horaires</h2><p className="text-sm">Contactez le restaurant pour les horaires d’ouverture.</p></section>;
    case "social-links":
      return <section data-testid="page-block-social-links" className="text-sm">Suivez le restaurant sur ses réseaux sociaux.</section>;
  }
}

const PublicPageRenderer = ({ restaurant, config: rawConfig, renderMenu }: PublicPageRendererProps) => {
  const config = parsePublishedPageConfig(rawConfig, restaurant);
  const zones: Record<string, ReactNode[]> = {};

  for (const block of [...config.blocks].sort((left, right) => left.order - right.order)) {
    const rendered = renderBlock(block, restaurant, renderMenu);
    if (rendered) {
      zones[block.zone] = [
        ...(zones[block.zone] ?? []),
        <Fragment key={block.id}>{rendered}</Fragment>,
      ];
    }
  }

  const style = {
    "--restaurant-primary": config.theme.theme_primary_color,
    "--restaurant-secondary": config.theme.theme_secondary_color,
    "--restaurant-background": config.theme.theme_background_color,
    "--restaurant-text": config.theme.theme_text_color,
    fontFamily: config.theme.theme_font_body,
  } as CSSProperties;

  if (config.templateId === "quick-service") return <QuickServiceTemplate templateId={config.templateId} zones={zones} style={style} />;
  if (config.templateId === "minimal") return <MinimalTemplate templateId={config.templateId} zones={zones} style={style} />;
  return <BistroTemplate templateId={config.templateId} zones={zones} style={style} />;
};

export default PublicPageRenderer;
