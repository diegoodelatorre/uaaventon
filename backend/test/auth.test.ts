import crypto from "crypto";
import request from "supertest";
import bcrypt from "bcrypt";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { User } from "../src/models/index.js";

describe("Integration Tests - Authentication (/api/auth)", () => {
  let validPasswordHash: string;

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || "test_jwt_secret_uaaventon";
    validPasswordHash = await bcrypt.hash("Password123", 4);
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("POST /api/auth/register", () => {
    it("debería rechazar correos que no sean @edu.uaa.mx (HTTP 400)", async () => {
      const response = await request(app).post("/api/auth/register").send({
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@gmail.com",
        phone_number: "4491234567",
        password: "Password123",
      });

      expect(response.status).toBe(400);
      expect(response.body.errors[0].msg).toBe(
        "El correo debe ser institucional (@edu.uaa.mx)"
      );
    });

    it("debería rechazar un usuario ya registrado y verificado (HTTP 409)", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 1,
        uaa_email: "diego@edu.uaa.mx",
        is_verified: true,
      } as unknown as User);

      const response = await request(app).post("/api/auth/register").send({
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
        phone_number: "4491234567",
        password: "Password123",
      });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe("El usuario ya está registrado");
    });

    it("debería indicar si el correo ya existe pero está pendiente de verificación (HTTP 409)", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 1,
        uaa_email: "diego@edu.uaa.mx",
        is_verified: false,
      } as unknown as User);

      const response = await request(app).post("/api/auth/register").send({
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
        phone_number: "4491234567",
        password: "Password123",
      });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "Este correo ya está registrado pero pendiente de verificación. Revisa tu bandeja o reenvía el enlace."
      );
    });

    it("debería registrar un estudiante válido y devolver HTTP 201", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue(null);
      vi.spyOn(User, "create").mockResolvedValue({
        id: 1,
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
        is_verified: false,
      } as unknown as User);

      const response = await request(app).post("/api/auth/register").send({
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
        phone_number: "4491234567",
        password: "Password123",
      });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe(
        "Usuario registrado exitosamente. Revisa tu correo institucional para verificar tu cuenta."
      );
    });
  });

  describe("POST /api/auth/login", () => {
    it("debería rechazar credenciales incorrectas con HTTP 401", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue(null);

      const response = await request(app).post("/api/auth/login").send({
        uaa_email: "noexiste@edu.uaa.mx",
        password: "Password123",
      });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(
        "Correo institucional o contraseña incorrectos"
      );
    });

    it("debería rechazar cuentas no verificadas con HTTP 403 y code EMAIL_NOT_VERIFIED", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 10,
        uaa_email: "diego@edu.uaa.mx",
        password_hash: validPasswordHash,
        is_driver: false,
        is_enabled: true,
        is_verified: false,
      } as unknown as User);

      const response = await request(app).post("/api/auth/login").send({
        uaa_email: "diego@edu.uaa.mx",
        password: "Password123",
      });

      expect(response.status).toBe(403);
      expect(response.body.code).toBe("EMAIL_NOT_VERIFIED");
      expect(response.body.message).toBe(
        "Debes verificar tu correo institucional antes de iniciar sesión"
      );
    });

    it("debería iniciar sesión y devolver un token JWT válido (HTTP 200)", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 10,
        uaa_email: "diego@edu.uaa.mx",
        password_hash: validPasswordHash,
        is_driver: false,
        is_enabled: true,
        is_verified: true,
      } as unknown as User);

      const response = await request(app).post("/api/auth/login").send({
        uaa_email: "diego@edu.uaa.mx",
        password: "Password123",
      });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe("Inicio de sesión exitoso");
      expect(response.body.token).toBeTypeOf("string");
      expect(response.body.user).toEqual({
        id: 10,
        uaa_email: "diego@edu.uaa.mx",
        is_driver: false,
      });
    });
  });

  describe("POST /api/auth/verify-email", () => {
    it("debería activar la cuenta cuando el token es válido y vigente (HTTP 200)", async () => {
      const rawToken = "a".repeat(64);
      const hashedToken = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");

      const findSpy = vi.spyOn(User, "findOne").mockResolvedValue({
        id: 15,
        uaa_email: "diego@edu.uaa.mx",
        is_verified: false,
        verification_token: hashedToken,
        verification_expires: new Date(Date.now() + 60 * 60 * 1000),
      } as unknown as User);

      const updateSpy = vi
        .spyOn(User, "update")
        .mockResolvedValue([1] as unknown as [number]);

      const response = await request(app)
        .post("/api/auth/verify-email")
        .send({ token: rawToken });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe(
        "Correo verificado exitosamente. Ya puedes iniciar sesión."
      );
      expect(findSpy).toHaveBeenCalledWith({
        where: { verification_token: hashedToken, is_enabled: true },
      });
      expect(updateSpy).toHaveBeenCalledWith(
        {
          is_verified: true,
          verification_token: null,
          verification_expires: null,
        },
        { where: { id: 15 } }
      );
    });

    it("debería rechazar un token inválido o ya utilizado (HTTP 400)", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/auth/verify-email")
        .send({ token: "token_inexistente" });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        "El enlace de verificación es inválido o ya fue utilizado."
      );
    });

    it("debería rechazar un token expirado (HTTP 400)", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 15,
        uaa_email: "diego@edu.uaa.mx",
        is_verified: false,
        verification_token: "hash_expirado",
        verification_expires: new Date(Date.now() - 60 * 1000),
      } as unknown as User);

      const response = await request(app)
        .post("/api/auth/verify-email")
        .send({ token: "token_expirado" });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        "El enlace de verificación ha expirado. Solicita uno nuevo."
      );
    });
  });

  describe("POST /api/auth/resend-verification", () => {
    it("debería reenviar el enlace si pasó el periodo de espera de 60s (HTTP 200)", async () => {
      const twentyTwoHoursLeft = new Date(Date.now() + 22 * 60 * 60 * 1000);

      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 20,
        first_name: "Diego",
        uaa_email: "diego@edu.uaa.mx",
        is_enabled: true,
        is_verified: false,
        verification_expires: twentyTwoHoursLeft,
      } as unknown as User);

      const updateSpy = vi
        .spyOn(User, "update")
        .mockResolvedValue([1] as unknown as [number]);

      const response = await request(app)
        .post("/api/auth/resend-verification")
        .send({ uaa_email: "diego@edu.uaa.mx" });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe(
        "Hemos enviado un nuevo enlace de verificación a tu correo institucional."
      );
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });

    it("debería aplicar cooldown de 60 segundos si se solicita demasiado rápido (HTTP 429)", async () => {
      const almostFull24HoursLeft = new Date(
        Date.now() + 24 * 60 * 60 * 1000 - 10 * 1000
      );

      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 20,
        first_name: "Diego",
        uaa_email: "diego@edu.uaa.mx",
        is_enabled: true,
        is_verified: false,
        verification_expires: almostFull24HoursLeft,
      } as unknown as User);

      const response = await request(app)
        .post("/api/auth/resend-verification")
        .send({ uaa_email: "diego@edu.uaa.mx" });

      expect(response.status).toBe(429);
    });

    it("debería devolver 409 si la cuenta ya está verificada", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 20,
        first_name: "Diego",
        uaa_email: "diego@edu.uaa.mx",
        is_enabled: true,
        is_verified: true,
      } as unknown as User);

      const response = await request(app)
        .post("/api/auth/resend-verification")
        .send({ uaa_email: "diego@edu.uaa.mx" });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "Esta cuenta ya se encuentra verificada. Puedes iniciar sesión."
      );
    });
  });
});