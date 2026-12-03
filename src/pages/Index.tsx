import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import HeroSection from "@/components/sections/HeroSection";
import { Button } from "@/components/ui/button";
import { ArrowRight, Leaf } from "lucide-react";
import { MenuItem } from "@/components/menu/MenuItemCard";
import DishCardSkeleton from "@/components/ui/dish-card-skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { useOptimizedPerformanceMonitoring } from "@/hooks/useOptimizedPerformanceMonitoring";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as menuService from "@/services/menuService";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";
import pageLocales from "@/data/page-locales.fr.json";
import { useTenant } from "@/contexts/TenantContext";

const homeLocale = pageLocales.home;

const Index = () => {
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const { getTenantLink, restaurant } = useTenant();

  // Performance monitoring pour la page d'accueil
  useOptimizedPerformanceMonitoring('HomePage');

  const { data: signatureDishes = [], isLoading } = useQuery<MenuItem[]>({
    queryKey: queryKeys.client.signatureDishesByRestaurant(restaurant?.id ?? "pending"),
    queryFn: async () => {
      try {
        const dishes = await menuService.getOptimizedSignatureDishes(restaurant!.id);
        logger.info("Signature dishes loaded", { count: dishes.length });
        return dishes;
      } catch (error) {
        logger.warn("Failed to load signature dishes", { error });
        return [];
      }
    },
    enabled: Boolean(restaurant?.id),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Préchargement des données menu pour améliorer la navigation
  useEffect(() => {
    const preloadMenuData = async () => {
      try {
        await queryClient.prefetchQuery({
          queryKey: queryKeys.client.categoriesAndMenuByRestaurant(restaurant.id),
          queryFn: () => menuService.getCategoriesAndMenuItems(restaurant.id),
          staleTime: 2 * 60 * 1000,
          gcTime: 10 * 60 * 1000,
        });
        logger.info("Menu data preloaded for faster navigation");
      } catch (error) {
        logger.warn("Menu preload failed, data will load on demand", { error });
      }
    };

    // Précharger après un délai pour ne pas impacter le chargement initial
    if (!restaurant?.id) return;
    const timeoutId = setTimeout(preloadMenuData, 2000);
    return () => clearTimeout(timeoutId);
  }, [queryClient, restaurant?.id]);

  // Function to handle intersection observer for animations
  useEffect(() => {
    const animatedElements = document.querySelectorAll('.animate-on-scroll');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('opacity-100');
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1
    });
    animatedElements.forEach(element => {
      observer.observe(element);
    });
    return () => {
      animatedElements.forEach(element => {
        observer.unobserve(element);
      });
    };
  }, []);
  return <Layout>
      {/* New Hero Section */}
      <HeroSection />

      {/* Featured Section - Optimized for mobile */}
      <section id="featured-section" className={`${isMobile ? 'py-8' : 'py-16'} bg-wood relative`}>
        <div className={`container-custom ${isMobile ? 'px-3' : ''}`}>
          <h2 className={`section-title text-center ${isMobile ? 'mb-6 text-xl' : 'mb-12'} animate-on-scroll fade-in`}>
            <span className="inline-flex items-center">
              <Leaf className={`${isMobile ? 'h-6 w-6 mr-1.5' : 'h-8 w-8 mr-2'} text-sapidite-foret`} />
              <span className={isMobile ? 'text-lg' : ''}>{homeLocale.featured.sectionTitle}</span>
            </span>
          </h2>

          <div className={isMobile ? 'min-h-[300px]' : 'min-h-[400px]'}>
            {isLoading ? <div className={`grid ${isMobile ? 'grid-cols-2 gap-2.5' : 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8'}`}>
                {Array(6).fill(0).map((_, index) => <DishCardSkeleton key={index} />)}
              </div> : <>
                {signatureDishes.length > 0 ? <div className={`grid ${isMobile ? 'grid-cols-2 gap-2.5' : 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8'}`}>
                    {signatureDishes.map((item, index) => <div key={item.id} className="bg-white rounded-lg overflow-hidden shadow-lg transition-all duration-300 hover:shadow-xl hover:scale-[1.02] opacity-0 animate-[fadeInUp_0.6s_ease-out_forwards]" style={{
                animationDelay: `${index * 0.1}s`
              }}>
                        <div className={`${isMobile ? 'h-24' : 'h-32 sm:h-56'} overflow-hidden relative`}>
                          <img src={item.image || "https://images.unsplash.com/photo-1504674900247-0877df9cc836?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=1170&q=80"} alt={item.name} className="w-full h-full object-cover transition-transform duration-700 hover:scale-110" loading="lazy" sizes={isMobile ? "50vw" : "(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"} />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent"></div>
                        </div>
                        <div className={`${isMobile ? 'p-2' : 'p-3 sm:p-6'} border-t-4 border-sapidite-or`}>
                          <h3 className={`${isMobile ? 'text-xs font-semibold mb-1' : 'text-base sm:text-xl font-semibold mb-1 sm:mb-2'} text-sapidite-marron leading-tight`}>
                            {item.name}
                          </h3>
                          <p className={`${isMobile ? 'text-xs mb-1' : 'text-sm mb-2 sm:mb-4'} text-gray-600 line-clamp-2`}>
                            {item.description}
                          </p>
                          <div className="flex items-center justify-between">
                            <span className={`font-medium text-sapidite-marron ${isMobile ? 'text-xs' : 'text-sm sm:text-lg'}`}>
                              {item.price.toLocaleString()} FCFA
                            </span>
                            <Link to={getTenantLink("/commander")} className={`text-sapidite-or hover:text-sapidite-marron flex items-center transition-colors duration-300 ${isMobile ? 'text-xs' : 'text-sm sm:text-base'}`}>
                              <span className={isMobile ? 'hidden' : ''}>{homeLocale.featured.menuLinkDesktop}</span>
                              <span className={isMobile ? '' : 'hidden'}>{homeLocale.featured.menuLinkMobile}</span>
                              <ArrowRight className={`ml-1 ${isMobile ? 'h-2.5 w-2.5' : 'h-3 w-3 sm:h-4 sm:w-4'}`} />
                            </Link>
                          </div>
                        </div>
                      </div>)}
                  </div> : <div className={`text-center ${isMobile ? 'py-6' : 'py-8'} opacity-100 transition-opacity duration-300`}>
                    <p className={`text-gray-600 ${isMobile ? 'text-sm' : ''}`}>{homeLocale.featured.emptyStateTitle}</p>
                    <Link to={getTenantLink("/commander")} className={`text-sapidite-or hover:text-sapidite-marron transition-colors duration-300 ${isMobile ? 'text-sm' : ''}`}>
                      {homeLocale.featured.emptyStateAction}
                    </Link>
                  </div>}
              </>}
          </div>
        </div>
      </section>

      {/* About Section - Enhanced for mobile */}
      

      {/* Testimonial Section - Mobile optimized */}
      

      {/* CTA Section - Mobile optimized */}
      <section className={`${isMobile ? 'py-8' : 'py-16'} relative overflow-hidden`}>
        <div className="absolute inset-0 bg-sapidite-foret opacity-95"></div>
        <div className="absolute inset-0 bg-forest-pattern bg-cover bg-center opacity-10"></div>
        
        <div className={`container-custom relative z-10 ${isMobile ? 'px-3' : ''}`}>
          <div className={`text-center max-w-2xl mx-auto animate-on-scroll zoom-in`}>
            <h2 className={`${isMobile ? 'text-xl' : 'text-3xl'} font-heading font-bold ${isMobile ? 'mb-3' : 'mb-4'} text-white`}>
              {homeLocale.cta.title}
            </h2>
            <p className={`${isMobile ? 'mb-4 text-sm' : 'mb-8 text-lg'} text-white/90`}>
              {homeLocale.cta.description}
            </p>
            <div className={`flex ${isMobile ? 'flex-col space-y-2' : 'flex-col sm:flex-row justify-center space-y-4 sm:space-y-0 sm:space-x-4'}`}>
              <Button asChild size={isMobile ? "default" : "lg"} className={`bg-sapidite-or hover:bg-sapidite-or/80 text-white shadow-lg transition-all duration-300 ${isMobile ? 'text-sm' : ''}`}>
                <Link to={getTenantLink("/commander")}>
                  {homeLocale.cta.button}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </Layout>;
};

export default Index;
