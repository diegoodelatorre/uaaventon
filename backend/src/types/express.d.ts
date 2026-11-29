export interface JwtUserPayload {
  id: number;
  uaa_email: string;
  is_driver: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload | undefined;
    }
  }
}