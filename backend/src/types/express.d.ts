export interface JwtUserPayload {
  id: number;
  uaa_email: string;
  is_driver: boolean;
  first_name?: string | undefined;
  last_name?: string | undefined;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload | undefined;
    }
  }
}