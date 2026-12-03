import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import appImages from "@/data/app-images.json";
import pageLocales from "@/data/page-locales.fr.json";
import { useTenant } from "@/contexts/TenantContext";

const heroImages = appImages.home.heroSlides;
const homeLocale = pageLocales.home;

const formatWithIndex = (template: string, index: number) =>
  template.replace("{{index}}", String(index));

const HeroSection = () => {
  const { isTenant, restaurant, getTenantLink } = useTenant();
  const [currentSlide, setCurrentSlide] = useState(0);

  const totalSlides = heroImages.length;

  // Auto-slide functionality
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % totalSlides);
    }, 6000); // Increased to 6 seconds for better UX

    return () => clearInterval(interval);
  }, [totalSlides]);

  const scrollToNextSection = () => {
    const nextSection = document.querySelector('#featured-section');
    if (nextSection) {
      nextSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {/* Background Images Carousel */}
      <div className="absolute inset-0">
        {heroImages.map((image, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-all duration-1500 ease-in-out ${
              index === currentSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
            }`}
          >
            <img
              src={image}
              alt={formatWithIndex(homeLocale.hero.imageAltTemplate, index + 1)}
              className="w-full h-full object-cover"
            />
          </div>
        ))}
        {/* Gradient overlay for better text readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/50 to-black/60"></div>
      </div>

      {/* Carousel indicators - Left side */}
      <div className="absolute left-6 top-1/2 transform -translate-y-1/2 z-20 hidden md:flex flex-col space-y-2">
        {heroImages.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentSlide(index)}
            className={`w-2 h-8 rounded-full transition-all duration-300 ${
              index === currentSlide 
                ? 'bg-sapidite-or shadow-lg' 
                : 'bg-white/30 hover:bg-white/50'
            }`}
          />
        ))}
      </div>

      {/* Main Content */}
      <div className="relative z-10 text-center max-w-5xl mx-auto px-4 pt-16">
        <h1 className="text-4xl md:text-6xl lg:text-7xl font-heading font-bold text-white mb-6 drop-shadow-2xl">
          {isTenant && restaurant?.name ? (
            <span>{restaurant.name}</span>
          ) : (
            <>
              {homeLocale.hero.titlePrefix} <span className="text-sapidite-or">{homeLocale.hero.titleHighlight}</span>
            </>
          )}
        </h1>
        
        <h2 className="text-lg md:text-xl lg:text-2xl text-white/95 mb-8 font-light drop-shadow-lg max-w-2xl mx-auto">
          {isTenant && restaurant?.description ? restaurant.description : homeLocale.hero.subtitle}
        </h2>

        <div className="flex flex-col sm:flex-row justify-center items-center space-y-4 sm:space-y-0 sm:space-x-6 mb-16">
          <Button 
            asChild 
            size="lg" 
            className="bg-sapidite-or hover:bg-sapidite-or/90 text-black font-semibold px-8 py-4 text-base rounded-full transition-all duration-300 shadow-xl hover:shadow-2xl hover:scale-105"
          >
            <Link to={getTenantLink("/commander")}>
              {homeLocale.hero.primaryCta}
            </Link>
          </Button>
          
          <Button 
            asChild 
            variant="outline" 
            size="lg" 
            className="hover:bg-white text-black font-semibold px-8 py-4 text-base rounded-full transition-all duration-300 shadow-xl hover:shadow-2xl hover:scale-105"
          >
            <Link to={getTenantLink("/reserver")}>
              {homeLocale.hero.secondaryCta}
            </Link>
          </Button>
        </div>
      </div>

      {/* Discover More Button - Bottom */}
      <button
        onClick={scrollToNextSection}
        className="absolute bottom-8 left-1/2 transform -translate-x-1/2 z-20 flex flex-col items-center text-white/70 hover:text-white transition-all duration-300 group"
      >
        <span className="text-sm font-medium mb-2">{homeLocale.hero.discoverMore}</span>
        <ChevronDown className="w-5 h-5 animate-bounce group-hover:animate-pulse" />
      </button>
    </section>
  );
};

export default HeroSection;
