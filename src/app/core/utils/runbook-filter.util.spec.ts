import { Runbook } from '../models/runbook.model';
import { extractTagCounts, filterRunbooks } from './runbook-filter.util';

const SAMPLE: Runbook[] = [
  {
    id: '1',
    title: 'Odoo: bloqueo contable en cierre fiscal',
    slug: 'odoo-bloqueo-contable',
    category: 'Odoo',
    tags: ['odoo-17', 'contabilidad'],
    symptom: 'Error de validación en período cerrado',
    rootCause: 'Fecha lock_date activa',
    steps: [{ order: 1, title: 'Consultar shell', detail: 'Inspeccionar compañía', command: 'odoo-bin shell' }],
    helpfulCount: 10,
    status: 'published',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-05T10:00:00.000Z',
  },
  {
    id: '2',
    title: 'VPN WireGuard sin resolución DNS',
    slug: 'wireguard-dns',
    category: 'Network',
    tags: ['vpn', 'dns'],
    symptom: 'Falla NXDOMAIN en dominios internos',
    rootCause: 'Falta split-DNS en systemd-resolved',
    steps: [{ order: 1, title: 'Revisar wg0', detail: 'Usar resolvectl', command: 'resolvectl status wg0' }],
    helpfulCount: 18,
    status: 'published',
    createdAt: '2026-10-02T10:00:00.000Z',
    updatedAt: '2026-10-04T10:00:00.000Z',
  },
  {
    id: '3',
    title: 'PostgreSQL: disco lleno por logs WAL',
    slug: 'postgres-wal-lleno',
    category: 'Software',
    tags: ['postgresql', 'odoo-17'],
    symptom: 'Base de datos en modo solo lectura',
    rootCause: 'archive_command fallando sin limpieza',
    steps: [{ order: 1, title: 'Revisar pg_wal', detail: 'Inspeccionar uso de disco' }],
    helpfulCount: 0,
    status: 'published',
    createdAt: '2026-10-02T10:00:00.000Z',
    updatedAt: '2026-10-08T10:00:00.000Z',
  },
];

describe('runbook filter utilities', () => {
  it('filters accent-insensitively across title, symptom, and commands', () => {
    const byAccent = filterRunbooks(SAMPLE, { query: 'VALIDACION', category: 'All', tag: null });
    expect(byAccent.map((r) => r.id)).toEqual(['1']);

    const byCommand = filterRunbooks(SAMPLE, { query: 'resolvectl', category: 'All', tag: null });
    expect(byCommand.map((r) => r.id)).toEqual(['2']);
  });

  it('combines category and tag filters', () => {
    const result = filterRunbooks(SAMPLE, { query: '', category: 'Odoo', tag: 'odoo-17' });
    expect(result.map((r) => r.id)).toEqual(['1']);
  });

  it('sorts newest updatedAt first even with zero helpful votes, breaking ties by helpfulCount', () => {
    const withTie: Runbook[] = [
      ...SAMPLE,
      {
        ...SAMPLE[1],
        id: '4',
        helpfulCount: 25,
        updatedAt: '2026-10-04T10:00:00.000Z',
      },
    ];
    const result = filterRunbooks(withTie, { query: '', category: 'All', tag: null });
    expect(result.map((r) => r.id)).toEqual(['3', '1', '4', '2']);
  });

  it('extracts sorted tag counts within the requested limit', () => {
    const tags = extractTagCounts(SAMPLE, 3);
    expect(tags[0]).toEqual({ tag: 'odoo-17', count: 2 });
    expect(tags.length).toBe(3);
  });
});
