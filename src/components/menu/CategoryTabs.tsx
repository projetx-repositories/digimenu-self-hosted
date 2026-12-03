
import React from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ClientThemeId } from "@/features/client-theme/catalog";

export interface Category {
  id: string;
  name: string;
  order: number;
}

interface CategoryTabsProps {
  categories: Category[];
  selectedCategory: string;
  onCategorySelect: (categoryId: string) => void;
  variant?: ClientThemeId;
}

const CategoryTabs: React.FC<CategoryTabsProps> = ({
  categories,
  selectedCategory,
  onCategorySelect,
  variant = "classic",
}) => {
  const isMobile = useIsMobile();
  // Sort categories by their order
  const sortedCategories = [...categories].sort((a, b) => a.order - b.order);
  const isExpress = variant === "express-red";

  return (
    <div className={`${isMobile ? 'mb-4' : 'mb-6'} overflow-x-auto scrollbar-hide`}>
      <Tabs
        defaultValue={selectedCategory}
        value={selectedCategory}
        onValueChange={onCategorySelect}
        className="w-full"
      >
        <TabsList className={`${isExpress ? 'w-max rounded-full' : 'w-full rounded-[var(--client-button-radius)]'} flex gap-1 border border-[var(--client-border)] bg-[var(--client-soft-surface)] ${isMobile ? 'h-9 min-w-max p-0.5' : 'h-auto p-1'}`}>
          {sortedCategories.map((category) => (
            <TabsTrigger
              key={category.id}
              value={category.id}
              className={`${isMobile ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-sm'} whitespace-nowrap ${isExpress ? 'rounded-full' : 'rounded-[var(--client-button-radius)]'} font-medium text-[var(--client-text)]/70 transition-colors duration-150 data-[state=active]:bg-[var(--client-accent)] data-[state=active]:text-[var(--client-on-accent)]`}
            >
              {category.name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
};

export default CategoryTabs;
