export interface JwtPayload {
  sub: string;
  email?: string;
  app_metadata?: {
    roles?: string[];
  };
}
