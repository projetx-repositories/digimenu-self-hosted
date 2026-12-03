export const queryKeys = {
  admin: {
    dashboard: ["dashboard-data"] as const,
    menu: ["menu-data"] as const,
    menuByRestaurant: (restaurantId: string) => ["menu-data", restaurantId] as const,
    categories: ["admin", "categories-list"] as const,
    categoriesPage: ["admin", "categories-page"] as const,
    variants: ["variants"] as const,
    orders: ["orders"] as const,
    tables: ["tables"] as const,
    deliverySettings: (restaurantId: string) =>
      ["admin", "delivery-settings", restaurantId] as const,
    menuItem: (menuId: string) => ["menu-item", menuId] as const,
    menuItemVariants: (menuItemId: string) => ["menu-item-variants", menuItemId] as const,
    menuItemRecommendations: (menuItemId: string) => ["menu-item-recommendations", menuItemId] as const,
    restaurant: ["admin", "restaurant"] as const,
    clientThemeCatalog: ["admin", "client-theme-catalog"] as const,
  },
  client: {
    orders: ["client-orders"] as const,
    ordersByClientId: (clientId: string) => ["client-orders", "client-id", clientId] as const,
    categoriesAndMenu: ["categories-and-menu"] as const,
    categoriesAndMenuByRestaurant: (restaurantId: string) =>
      ["categories-and-menu", restaurantId] as const,
    deliverySettings: (restaurantId: string) =>
      ["delivery-settings", restaurantId] as const,
    signatureDishes: ["signature-dishes"] as const,
    signatureDishesByRestaurant: (restaurantId: string) =>
      ["signature-dishes", restaurantId] as const,
    orderByIdRoot: ["order-by-id"] as const,
    orderById: (orderId: string) => ["order-by-id", orderId] as const,
  },
} as const;
