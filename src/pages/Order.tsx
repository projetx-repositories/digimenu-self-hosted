
import React, { useState, useEffect } from "react";
import Layout from "@/components/layout/Layout";
import { useIsDesktop, useIsMobile } from "@/hooks/use-mobile";
import OptimizedMenuSection from "@/components/order/OptimizedMenuSection";
import OrderSummary from "@/components/order/OrderSummary";
import MobileCartButton from "@/components/order/MobileCartButton";
import MobileCartModal from "@/components/order/MobileCartModal";
import { useCart } from "@/hooks/useCart";
import { useTenant } from "@/contexts/TenantContext";
import ExpressOrderLayout from "@/components/order/ExpressOrderLayout";
import CafeOrderLayout from "@/components/order/CafeOrderLayout";

const Order = () => {
  const [isCartOpen, setIsCartOpen] = useState(false);
  const isMobile = useIsMobile();
  const isDesktop = useIsDesktop();
  const { clientTheme } = useTenant();
  const isExpress = clientTheme === "express-red";
  const isCafePeach = clientTheme === "cafe-peach";
  
  const {
    cartItems,
    addToCart,
    updateCartItemQuantity,
    clearCart,
    getTotalItems
  } = useCart();

  const handleOrderSuccess = () => {
    clearCart();
    setIsCartOpen(false);
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const menu = <OptimizedMenuSection onAddToCart={addToCart} variant={clientTheme} />;
  const orderSummary = (
    <OrderSummary
      cartItems={cartItems}
      onUpdateQuantity={updateCartItemQuantity}
      onClose={() => {}}
      showCloseButton={false}
      onOrderSuccess={clearCart}
      variant={clientTheme}
    />
  );

  return (
    <Layout>
      <div className={isExpress || isCafePeach ? "" : `${isMobile ? 'pt-14' : 'pt-16 md:pt-20'}`}>
        <div className={`${isExpress ? 'px-3 py-4 lg:px-6 lg:py-6' : isCafePeach ? '' : `container-custom ${isMobile ? 'py-3 px-2' : 'py-6 md:py-8'}`}`}>
          {isExpress ? (
            <ExpressOrderLayout
              menu={menu}
              order={orderSummary}
              showDesktopOrder={isDesktop}
            />
          ) : isCafePeach ? (
            <CafeOrderLayout
              menu={menu}
              order={orderSummary}
              showDesktopOrder={isDesktop}
            />
          ) : (
            <div className="flex flex-col gap-6 lg:flex-row">
              {menu}
              {isDesktop && (
                <div className="w-full lg:w-96">
                  <div className="sticky top-24">{orderSummary}</div>
                </div>
              )}
            </div>
          )}

          {/* Mobile Cart Button */}
          {!isDesktop && getTotalItems() > 0 && (
            <MobileCartButton
              totalItems={getTotalItems()}
              onClick={() => setIsCartOpen(true)}
              variant={clientTheme}
            />
          )}

          {/* Mobile Cart Modal */}
          {!isDesktop && (
            <MobileCartModal
              isOpen={isCartOpen}
              onClose={() => setIsCartOpen(false)}
              cartItems={cartItems}
              onUpdateQuantity={updateCartItemQuantity}
              onOrderSuccess={handleOrderSuccess}
              variant={clientTheme}
            />
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Order;
