export type DemoRequest = { name: string; establishment: string; city: string; type: string; need: string };
export function buildDemoWhatsAppUrl(data: DemoRequest): string {
  const message = `Bonjour, je souhaite découvrir DigiMenu.\nNom : ${data.name}\nÉtablissement : ${data.establishment}\nType : ${data.type}\nVille : ${data.city}\nBesoin : ${data.need}`;
  return `https://wa.me/242066530023?text=${encodeURIComponent(message)}`;
}
