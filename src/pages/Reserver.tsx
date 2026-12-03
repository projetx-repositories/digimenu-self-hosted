
import React from "react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Phone, MapPin, Car, Bed, Wifi, Coffee, Shield } from "lucide-react";
import appImages from "@/data/app-images.json";
import pageLocales from "@/data/page-locales.fr.json";

const hotelImages = appImages.reservation.hotelGallery;
const reservationLocale = pageLocales.reservation;

const formatWithIndex = (template: string, index: number) =>
  template.replace("{{index}}", String(index));

const Reserver = () => {
  const handleCallHotel = () => {
    window.location.href = "tel:+242066512345";
  };

  const hotelServices = [
    { icon: Bed, ...reservationLocale.services.items[0] },
    { icon: Wifi, ...reservationLocale.services.items[1] },
    { icon: Coffee, ...reservationLocale.services.items[2] },
    { icon: Car, ...reservationLocale.services.items[3] },
    { icon: Shield, ...reservationLocale.services.items[4] }
  ];

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative min-h-[60vh] flex items-center justify-center bg-gradient-to-br from-sapidite-foret to-sapidite-marron">
        <div className="absolute inset-0 bg-black/30"></div>
        <div className="relative z-10 text-center max-w-4xl mx-auto px-4">
          <h1 className="text-5xl md:text-7xl font-heading font-bold text-white mb-6">
            {reservationLocale.hero.titlePrefix} <span className="text-sapidite-or">{reservationLocale.hero.titleHighlight}</span>
          </h1>
          <p className="text-xl md:text-2xl text-white/90 mb-8">
            {reservationLocale.hero.subtitle}
          </p>
        </div>
      </section>

      {/* Message principal */}
      <section className="py-16 bg-sapidite-beige">
        <div className="container-custom">
          <div className="max-w-4xl mx-auto text-center">
            <div className="bg-white rounded-lg shadow-xl p-8 mb-12">
              <h2 className="text-3xl font-heading font-bold text-sapidite-marron mb-6">
                {reservationLocale.mainCard.title}
              </h2>
              <div className="flex items-center justify-center mb-6">
                <Car className="h-8 w-8 text-sapidite-or mr-3" />
                <MapPin className="h-8 w-8 text-sapidite-or mr-3" />
                <Bed className="h-8 w-8 text-sapidite-or" />
              </div>
              <p className="text-lg text-gray-700 leading-relaxed mb-8">
                {reservationLocale.mainCard.description}
              </p>
              <Button 
                onClick={handleCallHotel}
                size="lg" 
                className="bg-sapidite-or hover:bg-sapidite-or/80 text-white font-semibold px-8 py-4 text-lg rounded-full shadow-lg"
              >
                <Phone className="h-5 w-5 mr-2" />
                {reservationLocale.mainCard.button}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Galerie d'images */}
      <section className="py-16 bg-white">
        <div className="container-custom">
          <h2 className="section-title text-center mb-12">
            {reservationLocale.gallery.title}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {hotelImages.map((image, index) => (
              <div key={index} className="relative h-64 overflow-hidden rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
                <img
                  src={image}
                  alt={formatWithIndex(reservationLocale.gallery.imageAltTemplate, index + 1)}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent"></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Services de l'hôtel */}
      <section className="py-16 bg-wood">
        <div className="container-custom">
          <h2 className="section-title text-center mb-12">
            {reservationLocale.services.title}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {hotelServices.map((service, index) => {
              const IconComponent = service.icon;
              return (
                <div key={index} className="bg-white p-6 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300">
                  <div className="flex items-center mb-4">
                    <IconComponent className="h-8 w-8 text-sapidite-or mr-3" />
                    <h3 className="text-xl font-semibold text-sapidite-marron">{service.title}</h3>
                  </div>
                  <p className="text-gray-600">{service.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Informations de contact */}
      <section className="py-16 bg-sapidite-foret">
        <div className="container-custom">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl font-heading font-bold text-white mb-8">
              {reservationLocale.contact.title}
            </h2>
            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-8">
              <h3 className="text-2xl font-semibold text-sapidite-or mb-6">
                {reservationLocale.contact.hotelName}
              </h3>
              <div className="space-y-4 text-white/90">
                <div className="flex items-center justify-center">
                  <MapPin className="h-5 w-5 mr-2 text-sapidite-or" />
                  <span>{reservationLocale.contact.address}</span>
                </div>
                <div className="flex items-center justify-center">
                  <Phone className="h-5 w-5 mr-2 text-sapidite-or" />
                  <span className="text-xl font-semibold">{reservationLocale.contact.phone}</span>
                </div>
                <div className="flex items-center justify-center">
                  <Car className="h-5 w-5 mr-2 text-sapidite-or" />
                  <span>{reservationLocale.contact.transportInfo}</span>
                </div>
              </div>
              <div className="mt-8">
                <Button 
                  onClick={handleCallHotel}
                  size="lg" 
                  className="bg-sapidite-or hover:bg-sapidite-or/80 text-black font-semibold px-8 py-3 rounded-full"
                >
                  <Phone className="h-5 w-5 mr-2" />
                  {reservationLocale.contact.button}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Reserver;
