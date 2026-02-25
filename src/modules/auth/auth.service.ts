import { Injectable } from '@nestjs/common';

@Injectable()
export class AuthService {
  // Auth service is minimal now - Supabase handles authentication
  // User creation happens lazily in SupabaseJwtStrategy
  // This service can be extended for custom auth logic if needed in future
}
