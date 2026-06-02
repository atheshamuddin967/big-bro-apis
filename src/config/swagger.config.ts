import { registerAs } from '@nestjs/config';

export default registerAs('swagger', () => ({
  title: 'BigBros Security Platform API',
  description: 'Enterprise-grade API for security company booking platform',
  version: '1.0',
  path: 'api-docs',
}));
