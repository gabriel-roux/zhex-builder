export interface JwtPayload {
  sub: string; // User ID
  email: string;
  firstName: string;
  lastName: string;
  isAdmin?: boolean;
  companyId?: string;
  type:
    | 'access'
    | 'refresh'
  iat?: number; // Issued at
  exp?: number; // Expiration
  iss?: string; // Issuer
  aud?: string; // Audience
}

export interface JwtUserPayload {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isAdmin: boolean;
  companyId?: string;
}