import type { Request, Response } from "express";
import { UserService } from "../services/user.service.js";
import { hashPassword } from "../utils/password.util.js";
import {
  AuthService,
  VERIFICATION_TTL_MS,
  RESEND_COOLDOWN_MS,
} from "../services/auth.service.js";
import { EmailService } from "../services/email.service.js";

const userService = new UserService();
const authService = new AuthService();
const emailService = new EmailService();

export class AuthController {
  constructor() {}

  public async registerUser(req: Request, res: Response) {
    try {
      const { first_name, last_name, uaa_email, phone_number, password } = req.body;

      const existingUser = await userService.findByEmail(uaa_email);
      if (existingUser) {
        if (!existingUser.is_verified) {
          return res.status(400).json({
            message:
              "Este correo ya está registrado pero pendiente de verificación. Revisa tu bandeja o reenvía el enlace.",
          });
        }
        return res.status(400).json({ message: "El usuario ya está registrado" });
      }

      const password_hash = await hashPassword(password);
      const { rawToken, hashedToken, expiresAt } =
        authService.generateVerificationToken();

      await userService.create({
        first_name,
        last_name,
        uaa_email,
        phone_number,
        password_hash,
        is_verified: false,
        verification_token: hashedToken,
        verification_expires: expiresAt,
      });

      try {
        await emailService.sendVerificationEmail(uaa_email, first_name, rawToken);
      } catch (emailErr) {
        console.error("Error enviando correo en registerUser:", emailErr);
        return res.status(201).json({
          message:
            "Tu cuenta fue creada, pero hubo un problema al enviar el correo. Intenta reenviar el enlace desde el inicio de sesión.",
        });
      }

      return res.status(201).json({
        message:
          "Usuario registrado exitosamente. Revisa tu correo institucional para verificar tu cuenta.",
      });
    } catch (error) {
      console.error("Error en registerUser:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async loginUser(req: Request, res: Response) {
    try {
      const { uaa_email, password } = req.body;
      const result = await authService.login(uaa_email, password);

      return res.status(200).json({
        message: "Inicio de sesión exitoso",
        ...result,
      });
    } catch (error: unknown) {
      if (error instanceof Error && error.message === "INVALID_CREDENTIALS") {
        return res
          .status(401)
          .json({ message: "Correo institucional o contraseña incorrectos" });
      }
      if (error instanceof Error && error.message === "EMAIL_NOT_VERIFIED") {
        return res.status(403).json({
          message: "Debes verificar tu correo institucional antes de iniciar sesión",
          code: "EMAIL_NOT_VERIFIED",
        });
      }
      console.error("Error en loginUser:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async verifyEmail(req: Request, res: Response) {
    try {
      const { token } = req.body as { token: string };
      const hashedToken = authService.hashVerificationToken(token);

      const user = await userService.findByVerificationToken(hashedToken);
      if (!user) {
        return res.status(400).json({
          message: "El enlace de verificación es inválido o ya fue utilizado.",
        });
      }

      if (
        !user.verification_expires ||
        new Date(user.verification_expires).getTime() < Date.now()
      ) {
        return res.status(400).json({
          message: "El enlace de verificación ha expirado. Solicita uno nuevo.",
        });
      }

      await userService.verifyUserEmail(user.id);

      return res.status(200).json({
        message: "Correo verificado exitosamente. Ya puedes iniciar sesión.",
      });
    } catch (error) {
      console.error("Error en verifyEmail:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async resendVerification(req: Request, res: Response) {
    try {
      const { uaa_email } = req.body as { uaa_email: string };
      const user = await userService.findByEmail(uaa_email);

      if (!user || !user.is_enabled) {
        return res.status(200).json({
          message:
            "Si el correo está registrado y pendiente de verificación, recibirás un nuevo enlace.",
        });
      }

      if (user.is_verified) {
        return res.status(400).json({
          message: "Esta cuenta ya se encuentra verificada. Puedes iniciar sesión.",
        });
      }

      if (user.verification_expires) {
        const issuedAt =
          new Date(user.verification_expires).getTime() - VERIFICATION_TTL_MS;
        const elapsed = Date.now() - issuedAt;
        if (elapsed < RESEND_COOLDOWN_MS) {
          const remainingSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
          return res.status(429).json({
            message: `Espera ${remainingSeconds} segundos antes de solicitar otro correo.`,
          });
        }
      }

      const { rawToken, hashedToken, expiresAt } =
        authService.generateVerificationToken();

      await userService.updateVerificationToken(user.id, hashedToken, expiresAt);
      await emailService.sendVerificationEmail(user.uaa_email, user.first_name, rawToken);

      return res.status(200).json({
        message: "Hemos enviado un nuevo enlace de verificación a tu correo institucional.",
      });
    } catch (error) {
      console.error("Error en resendVerification:", error);
      return res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ message: "No autorizado" });
        return;
      }

      const profileData = await userService.getProfileWithStats(userId);
      if (!profileData) {
        res.status(404).json({ message: "Usuario no encontrado" });
        return;
      }

      res.status(200).json(profileData);
    } catch (error) {
      console.error("Error en getProfile:", error);
      res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async updatePhone(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const { phone_number } = req.body;

      if (!userId) {
        res.status(401).json({ message: "No autorizado" });
        return;
      }

      await userService.updatePhone(userId, phone_number);
      res.status(200).json({
        message: "Teléfono actualizado exitosamente",
        phone_number,
      });
    } catch (error) {
      console.error("Error en updatePhone:", error);
      res.status(500).json({ message: "Error interno del servidor" });
    }
  }

  public async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ message: "No autorizado" });
        return;
      }

      const { first_name, last_name, phone_number, license_number } = req.body;

      const updatedUser = await userService.updateProfile(userId, {
        first_name,
        last_name,
        phone_number,
        license_number,
      });

      if (!updatedUser) {
        res.status(404).json({ message: "Usuario no encontrado" });
        return;
      }

      const token = authService.signToken({
        id: updatedUser.id,
        uaa_email: updatedUser.uaa_email,
        is_driver: Boolean(updatedUser.is_driver),
        first_name: updatedUser.first_name,
        last_name: updatedUser.last_name,
      });

      res.status(200).json({
        message: "Perfil actualizado exitosamente",
        user: updatedUser,
        token,
      });
    } catch (error) {
      console.error("Error en updateProfile:", error);
      res.status(500).json({ message: "Error interno del servidor" });
    }
  }
}