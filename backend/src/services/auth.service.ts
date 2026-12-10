import crypto from "crypto";
import jwt from "jsonwebtoken";
import { User } from "../models/index.js";
import { comparePassword } from "../utils/password.util.js";
import type { JwtUserPayload } from "../types/express.js";

export const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
export const RESEND_COOLDOWN_MS = 60 * 1000; // 60 segundos

export class AuthService {
  public generateVerificationToken(): {
    rawToken: string;
    hashedToken: string;
    expiresAt: Date;
  } {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = this.hashVerificationToken(rawToken);
    const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);

    return { rawToken, hashedToken, expiresAt };
  }

  public hashVerificationToken(rawToken: string): string {
    return crypto.createHash("sha256").update(rawToken).digest("hex");
  }

  public signToken(payload: JwtUserPayload): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET no está definido en las variables de entorno");
    }
    return jwt.sign(payload, secret, { expiresIn: "24h" });
  }

  public async login(uaa_email: string, password: string) {
    const user = await User.findOne({
      where: { uaa_email, is_enabled: true },
    });

    if (!user) {
      throw new Error("INVALID_CREDENTIALS");
    }

    const isPasswordValid = await comparePassword(password, user.password_hash);
    if (!isPasswordValid) {
      throw new Error("INVALID_CREDENTIALS");
    }

    if (!user.is_verified) {
      throw new Error("EMAIL_NOT_VERIFIED");
    }

    const payload: JwtUserPayload = {
      id: user.id,
      uaa_email: user.uaa_email,
      is_driver: Boolean(user.is_driver),
      first_name: user.first_name,
      last_name: user.last_name,
    };

    const token = this.signToken(payload);

    return {
      token,
      user: payload,
    };
  }
}