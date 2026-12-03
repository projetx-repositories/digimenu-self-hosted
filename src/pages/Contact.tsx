
import React from "react";
import Layout from "@/components/layout/Layout";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/sonner";
import { contactFormSchema } from "@/schemas/forms";
import { logger } from "@/utils/logger";
import { MapPin, Phone, Mail, Clock, Facebook, Instagram, Send } from "lucide-react";
import pageLocales from "@/data/page-locales.fr.json";
import { useTenant } from "@/contexts/TenantContext";
import { formatOpeningHours, hasConfiguredOpeningHours } from "@/features/restaurant-public-info/openingHours";

type ContactFormValues = z.infer<typeof contactFormSchema>;
const contactLocale = pageLocales.contact;
const contactFields = contactLocale.form.fields;

const Contact = () => {
  const { isTenant, restaurant, getTenantLink, clientTheme } = useTenant();
  const openingHours = hasConfiguredOpeningHours(restaurant?.opening_hours)
    ? formatOpeningHours(restaurant?.opening_hours)
    : [];
  const hasSocialLinks = Boolean(restaurant?.facebook_url || restaurant?.instagram_url);
  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      message: "",
    },
  });

  const onSubmit = (values: ContactFormValues) => {
    logger.info("Contact form submitted", { values });
    toast.success(contactLocale.toast.successTitle, {
      description: contactLocale.toast.successDescription,
      duration: 5000,
    });
    form.reset();
  };

  return (
    <Layout>
      <div
        data-testid="contact-surface"
        data-client-theme-surface={clientTheme}
        className="client-theme-page-surface min-h-full bg-[var(--client-page-bg)] text-[var(--client-text)]"
      >
      {/* Hero Section */}
      <section className="relative bg-[var(--client-soft-surface)] py-20">
        <div className="container-custom">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="mb-6 text-4xl font-heading font-bold text-[var(--client-heading)] md:text-5xl">
              {contactLocale.hero.title}
            </h1>
            <p className="text-xl leading-relaxed text-[var(--client-text)]/80">
              {contactLocale.hero.description}
            </p>
          </div>
        </div>
      </section>

      {/* Contact Content */}
      <section className="bg-[var(--client-surface)] py-16">
        <div className="container-custom">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] p-8 shadow-xl">
              <h2 className="mb-2 text-3xl font-heading font-bold text-[var(--client-heading)]">
                {contactLocale.form.title}
              </h2>
              <p className="mb-8 text-[var(--client-text)]/75">
                {contactLocale.form.description}
              </p>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{contactFields.name.label}</FormLabel>
                        <FormControl>
                          <Input placeholder={contactFields.name.placeholder} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{contactFields.email.label}</FormLabel>
                        <FormControl>
                          <Input placeholder={contactFields.email.placeholder} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{contactFields.phone.label}</FormLabel>
                        <FormControl>
                          <Input placeholder={contactFields.phone.placeholder} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="message"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{contactFields.message.label}</FormLabel>
                        <FormControl>
                          <Textarea placeholder={contactFields.message.placeholder} rows={6} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button type="submit" className="w-full rounded-[var(--client-button-radius)] bg-[var(--client-accent)] font-semibold text-white hover:brightness-90">
                    <Send className="h-4 w-4 mr-2" />
                    {contactLocale.form.submitButton}
                  </Button>
                </form>
              </Form>
            </div>

            <div className="h-full rounded-[var(--client-card-radius)] bg-[var(--client-soft-surface)] p-8 shadow-xl">
              <h2 className="mb-6 text-3xl font-heading font-bold text-[var(--client-heading)]">
                {isTenant && restaurant?.name ? `Coordonnées de ${restaurant.name}` : contactLocale.info.title}
              </h2>

              <div className="space-y-4">
                {restaurant?.address && <div className="flex items-start rounded-[var(--client-card-radius)] bg-[var(--client-surface)] p-4">
                  <MapPin className="mr-3 mt-0.5 h-5 w-5 shrink-0 text-[var(--client-accent)]" />
                  <div>
                    <h3 className="font-semibold text-[var(--client-heading)]">{contactLocale.info.addressTitle}</h3>
                    <p className="text-[var(--client-text)]/80">{restaurant.address}</p>
                  </div>
                </div>}

                {restaurant?.phone && <div className="flex items-start rounded-[var(--client-card-radius)] bg-[var(--client-surface)] p-4">
                  <Phone className="mr-3 mt-0.5 h-5 w-5 shrink-0 text-[var(--client-accent)]" />
                  <div>
                    <h3 className="font-semibold text-[var(--client-heading)]">{contactLocale.info.phoneTitle}</h3>
                    <a className="text-[var(--client-text)]/80 hover:text-[var(--client-accent)]" href={`tel:${restaurant.phone.replace(/[^\d+]/g, "")}`}>
                      {restaurant.phone}
                    </a>
                  </div>
                </div>}

                {restaurant?.contact_email && <div className="flex items-start rounded-[var(--client-card-radius)] bg-[var(--client-surface)] p-4">
                  <Mail className="mr-3 mt-0.5 h-5 w-5 shrink-0 text-[var(--client-accent)]" />
                  <div>
                    <h3 className="font-semibold text-[var(--client-heading)]">{contactLocale.info.emailTitle}</h3>
                    <a className="text-[var(--client-text)]/80 hover:text-[var(--client-accent)]" href={`mailto:${restaurant.contact_email}`}>
                      {restaurant.contact_email}
                    </a>
                  </div>
                </div>}

                {openingHours.length > 0 && <div className="flex items-start rounded-[var(--client-card-radius)] bg-[var(--client-surface)] p-4">
                  <Clock className="mr-3 mt-0.5 h-5 w-5 shrink-0 text-[var(--client-accent)]" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-[var(--client-heading)]">{contactLocale.info.hoursTitle}</h3>
                    <dl className="mt-2 space-y-1 text-sm text-[var(--client-text)]/80">
                      {openingHours.map((entry) => (
                        <div key={entry.day} className="flex justify-between gap-4">
                          <dt>{entry.label}</dt>
                          <dd className="font-medium text-[var(--client-text)]">{entry.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>}
              </div>

              {hasSocialLinks && <div className="mt-8 border-t border-[var(--client-border)] pt-6">
                <h3 className="mb-4 text-lg font-semibold text-[var(--client-heading)]">{contactLocale.info.socialTitle}</h3>
                <div className="flex space-x-3">
                  {restaurant?.facebook_url && <a href={restaurant.facebook_url} target="_blank" rel="noreferrer" className="rounded-full bg-[var(--client-surface)] p-2 text-[var(--client-heading)] transition-colors hover:text-[var(--client-accent)]" aria-label={contactLocale.info.socialAriaFacebook}>
                    <Facebook className="h-5 w-5" />
                  </a>}
                  {restaurant?.instagram_url && <a href={restaurant.instagram_url} target="_blank" rel="noreferrer" className="rounded-full bg-[var(--client-surface)] p-2 text-[var(--client-heading)] transition-colors hover:text-[var(--client-accent)]" aria-label={contactLocale.info.socialAriaInstagram}>
                    <Instagram className="h-5 w-5" />
                  </a>}
                </div>
              </div>}

              {restaurant?.google_maps_url && <div className="mt-8">
                <h3 className="mb-4 text-lg font-semibold text-[var(--client-heading)]">{contactLocale.info.mapTitle}</h3>
                <a
                  href={restaurant.google_maps_url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 rounded-[var(--client-button-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] px-5 py-4 font-semibold text-[var(--client-heading)] transition-colors hover:text-[var(--client-accent)]"
                >
                  <MapPin className="h-5 w-5" />
                  Voir sur Google Maps
                </a>
              </div>}
            </div>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="bg-[var(--client-heading)] py-16">
        <div className="container-custom text-center">
          <h2 className="text-3xl font-heading font-bold text-white mb-6">
            {contactLocale.cta.title}
          </h2>
          <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
            {contactLocale.cta.description}
          </p>
          <div className="flex flex-col sm:flex-row justify-center space-y-4 sm:space-y-0 sm:space-x-4">
            <Button asChild size="lg" className="rounded-[var(--client-button-radius)] bg-[var(--client-accent)] text-white hover:brightness-90">
              <Link to={getTenantLink("/commander")}>
                {contactLocale.cta.primaryButton}
              </Link>
            </Button>
          </div>
        </div>
      </section>
      </div>
    </Layout>
  );
};

export default Contact;
