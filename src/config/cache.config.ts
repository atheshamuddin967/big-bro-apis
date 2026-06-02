import { registerAs } from '@nestjs/config';

export default registerAs('cache', () => ({
  provider: 'cloudflare',
  cacheId: process.env.CLOUDFLARE_CACHE_ID,
  apiToken: process.env.CLOUDFLARE_API_TOKEN,
  zoneId: process.env.CLOUDFLARE_ZONE_ID,
  ttl: parseInt(process.env.CACHE_TTL || '300'),
}));
