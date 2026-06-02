import { Injectable } from '@nestjs/common';
import { CANONICAL_REGIONS, CanonicalRegion } from '../../common/data/regions';

@Injectable()
export class RegionsService {
  private cached: CanonicalRegion[] | null = null;

  list(): CanonicalRegion[] {
    if (!this.cached) {
      this.cached = [...CANONICAL_REGIONS].sort((a, b) =>
        a.label.localeCompare(b.label),
      );
    }
    return this.cached;
  }

  has(regionCode: string, cityCode: string): boolean {
    return this.list().some(
      (r) => r.regionCode === regionCode && r.cityCode === cityCode,
    );
  }
}
