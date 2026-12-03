import type { CSSProperties, ReactNode } from "react";

export interface TemplateLayoutProps {
  templateId: string;
  zones: Record<string, ReactNode[]>;
  style: CSSProperties;
}
