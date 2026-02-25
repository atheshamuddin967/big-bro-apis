import type { UserRole } from '@prisma/client';

export interface UserContext {
  userId: string; // Supabase UUID (same as User.id)
  email: string;
  role: UserRole; // Single role from your database
}
