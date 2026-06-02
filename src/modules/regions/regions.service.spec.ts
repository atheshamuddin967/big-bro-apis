import { RegionsService } from './regions.service';

describe('RegionsService', () => {
  it('list — returns seeded regions sorted by label', () => {
    const service = new RegionsService();
    const rows = service.list();
    expect(rows.length).toBeGreaterThan(0);
    const labels = rows.map((r) => r.label);
    const sorted = [...labels].sort((a, b) => a.localeCompare(b));
    expect(labels).toEqual(sorted);
    expect(rows.some((r) => r.regionCode === 'NG-LA')).toBe(true);
    expect(rows.some((r) => r.regionCode === 'KE-30')).toBe(true);
  });

  it('has — returns true for known, false for unknown', () => {
    const service = new RegionsService();
    expect(service.has('NG-LA', 'LOS')).toBe(true);
    expect(service.has('NG-LA', 'XXX')).toBe(false);
    expect(service.has('XX-YY', 'LOS')).toBe(false);
  });

  it('list — second call returns the same cached reference', () => {
    const service = new RegionsService();
    const a = service.list();
    const b = service.list();
    expect(a).toBe(b);
  });
});
