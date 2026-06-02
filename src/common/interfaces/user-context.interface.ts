import { UserRole } from '@prisma/client';

export interface UserContext {
  userId: string;
  id: string;
  phone: string;
  supabaseUid: string;
  role: UserRole;
}
