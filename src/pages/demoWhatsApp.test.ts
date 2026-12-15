import { describe, it, expect } from 'vitest';
import { buildDemoWhatsAppUrl } from './demoWhatsApp';
describe('demande de démonstration', () => {
  it('prépare un message lisible avec les informations saisies', () => {
    const url = new URL(buildDemoWhatsAppUrl({ name: 'Zoé', establishment: 'Chez A&B', city: 'Pointe-Noire', type: 'Restaurant', need: 'Démonstration' }));
    expect(url.hostname).toBe('wa.me');
    expect(url.pathname).toBe('/242066530023');
    expect(url.searchParams.get('text')).toContain('Chez A&B');
    expect(url.searchParams.get('text')).toContain('Pointe-Noire');
    expect(url.searchParams.get('text')).toContain('Zoé');
  });
});
