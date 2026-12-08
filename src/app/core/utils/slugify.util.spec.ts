import { ensureUniqueSlug, slugify } from './slugify.util';

describe('slugify utilities', () => {
  it('normalizes Spanish accents, ñ, and punctuation into clean hyphens', () => {
    expect(slugify('Odoo 17: bloqueo en cierre fiscal — Año 2026!')).toBe(
      'odoo-17-bloqueo-en-cierre-fiscal-ano-2026',
    );
  });

  it('falls back to "runbook" when input has no alphanumeric characters', () => {
    expect(slugify('   --- ///   ')).toBe('runbook');
  });

  it('returns the base slug when no collision exists', () => {
    expect(ensureUniqueSlug('VPN WireGuard DNS', ['otro-runbook'])).toBe('vpn-wireguard-dns');
  });

  it('appends incrementing numeric suffixes on slug collisions', () => {
    const existing = ['vpn-dns', 'vpn-dns-2'];
    expect(ensureUniqueSlug('VPN DNS', existing)).toBe('vpn-dns-3');
  });
});
