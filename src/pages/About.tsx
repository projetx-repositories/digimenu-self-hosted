
import React from "react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ChefHat, Heart, Award, Users } from "lucide-react";
import appImages from "@/data/app-images.json";
import pageLocales from "@/data/page-locales.fr.json";
import { useTenant } from "@/contexts/TenantContext";

const aboutLocale = pageLocales.about;
const valueIcons = [Heart, Award, Users];

const About = () => {
  const { isTenant, restaurant, getTenantLink } = useTenant();
  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative py-20 bg-gradient-to-br from-sapidite-beige to-white">
        <div className="container-custom">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="text-4xl md:text-5xl font-heading font-bold text-sapidite-marron mb-6">
              {isTenant && restaurant?.name ? `À propos de ${restaurant.name}` : aboutLocale.hero.title}
            </h1>
            <p className="text-xl text-gray-700 leading-relaxed">
              {isTenant && restaurant?.description ? restaurant.description : aboutLocale.hero.description}
            </p>
          </div>
        </div>
      </section>

      {/* Main Story */}
      <section className="py-16">
        <div className="container-custom">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <div className="flex items-center space-x-3 mb-6">
                <ChefHat className="h-8 w-8 text-sapidite-or" />
                <h2 className="text-3xl font-heading font-bold text-sapidite-marron">
                  {aboutLocale.mission.title}
                </h2>
              </div>
              <p className="text-gray-700 text-lg leading-relaxed">
                {aboutLocale.mission.paragraphs[0]}
              </p>
              <p className="text-gray-700 text-lg leading-relaxed">
                {aboutLocale.mission.paragraphs[1]}
              </p>
            </div>
            <div className="relative">
              <img
                src={appImages.about.storyImage}
                alt={aboutLocale.mission.imageAlt}
                className="w-full h-96 object-cover rounded-lg shadow-xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="py-16 bg-wood">
        <div className="container-custom">
          <h2 className="text-3xl font-heading font-bold text-center text-sapidite-marron mb-12">
            {aboutLocale.values.title}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {aboutLocale.values.items.map((value, index) => {
              const Icon = valueIcons[index] ?? Heart;

              return (
                <div key={value.title} className="bg-white p-8 rounded-lg shadow-lg text-center">
                  <Icon className="h-12 w-12 text-sapidite-or mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-sapidite-marron mb-4">{value.title}</h3>
                  <p className="text-gray-700">
                    {value.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-16 bg-sapidite-foret">
        <div className="container-custom text-center">
          <h2 className="text-3xl font-heading font-bold text-white mb-6">
            {aboutLocale.cta.title}
          </h2>
          <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
            {aboutLocale.cta.description}
          </p>
          <div className="flex flex-col sm:flex-row justify-center space-y-4 sm:space-y-0 sm:space-x-4">
            <Button asChild size="lg" className="bg-sapidite-or hover:bg-sapidite-or/80 text-black">
              <Link to={getTenantLink("/commander")}>
                {aboutLocale.cta.primaryButton}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-sapidite-foret">
              <Link to={getTenantLink("/contact")}>
                {aboutLocale.cta.secondaryButton}
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default About;
