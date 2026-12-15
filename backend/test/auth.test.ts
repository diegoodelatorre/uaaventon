import crypto from "crypto";
import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { Trip, TripPassenger, User, Vehicle } from "../src/models/index.js";
import { EmailService } from "../src/services/email.service.js";
import { AuthService } from "../src/services/auth.service.js";

describe("Integration Tests - Authentication & Profile (/api/auth)", () => {
  let validPasswordHash: string;
  let userToken: string;
  let driverToken: string;

  beforeAll(async () => {
    const secret = process.env.JWT_SECRET || "test_jwt_secret_uaaventon";
    process.env.JWT_SECRET = secret;
    validPasswordHash = await bcrypt.hash("Password123", 4);

    userToken = jwt.sign(
      {
        id: 10,
        uaa_email: "diego@edu.uaa.mx",
        is_driver: false,
        first_name: "Diego",
        last_name: "Delgado",
      },
      secret,
      { expiresIn: "1h" }
    );

    driverToken = jwt.sign(
      {
        id: 11,
        uaa_email: "conductor@edu.uaa.mx",
        is_driver: true,
        first_name: "Ana",
        last_name: "López",
      },
      secret,
      { expiresIn: "1h" }
    );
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
        uaa_email: "DIEGO@EDU.UAA.MX",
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
        first_name: "  Diego ",
        last_name: " Delgado ",
        uaa_email: "DIEGO@EDU.UAA.MX",
        phone_number: "4491234567",
        password: "Password123",
      });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe(
        "Usuario registrado exitosamente. Revisa tu correo institucional para verificar tu cuenta."
      );
    });

    it("debería devolver 201 con aviso si falla el envío de correo tras crear la cuenta", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue(null);
      vi.spyOn(User, "create").mockResolvedValue({ id: 2 } as unknown as User);
      vi.spyOn(
        EmailService.prototype,
        "sendVerificationEmail"
      ).mockRejectedValue(new Error("EMAIL_SEND_FAILED"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app).post("/api/auth/register").send({
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
        phone_number: "4491234567",
        password: "Password123",
      });

      expect(response.status).toBe(201);
      expect(response.body.message).toContain("hubo un problema al enviar el correo");
    });

    it("debería devolver 500 si ocurre un error de base de datos en registerUser", async () => {
      vi.spyOn(User, "findOne").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app).post("/api/auth/register").send({
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
        phone_number: "4491234567",
        password: "Password123",
      });

      expect(response.status).toBe(500);
    });
  });

  describe("POST /api/auth/login", () => {
    it("debería rechazar credenciales incorrectas con HTTP 401 (usuario inexistente)", async () => {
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

    it("debería rechazar contraseña incorrecta con HTTP 401", async () => {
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
        password: "WrongPassword",
      });

      expect(response.status).toBe(401);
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

    it("debería iniciar sesión y devolver un token JWT válido con nombre (HTTP 200)", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 10,
        first_name: "Diego",
        last_name: "Delgado",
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
        first_name: "Diego",
        last_name: "Delgado",
      });
    });

    it("debería devolver 500 si falla la base de datos en login", async () => {
      vi.spyOn(User, "findOne").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app).post("/api/auth/login").send({
        uaa_email: "diego@edu.uaa.mx",
        password: "Password123",
      });

      expect(response.status).toBe(500);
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

    it("debería devolver 500 si falla la base de datos en verifyEmail", async () => {
      vi.spyOn(User, "findOne").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .post("/api/auth/verify-email")
        .send({ token: "abc" });

      expect(response.status).toBe(500);
    });
  });

  describe("POST /api/auth/resend-verification", () => {
    it("debería devolver 200 genérico si el correo no existe o está deshabilitado", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/auth/resend-verification")
        .send({ uaa_email: "fantasma@edu.uaa.mx" });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain("recibirás un nuevo enlace");
    });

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

    it("debería devolver 500 si falla resendVerification", async () => {
      vi.spyOn(User, "findOne").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .post("/api/auth/resend-verification")
        .send({ uaa_email: "diego@edu.uaa.mx" });

      expect(response.status).toBe(500);
    });
  });

  describe("GET /api/auth/me", () => {
    it("debería devolver 401 sin token", async () => {
      const response = await request(app).get("/api/auth/me");
      expect(response.status).toBe(401);
    });

    it("debería devolver 404 si el usuario no existe", async () => {
      vi.spyOn(User, "findByPk").mockResolvedValue(null);

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Usuario no encontrado");
    });

    it("debería devolver perfil y estadísticas del usuario (HTTP 200)", async () => {
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 10,
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
        phone_number: "4491234567",
        is_driver: true,
        is_verified: true,
      } as unknown as User);
      vi.spyOn(Trip, "count").mockResolvedValueOnce(5).mockResolvedValueOnce(3);
      vi.spyOn(TripPassenger, "count")
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(2);
      vi.spyOn(Vehicle, "count").mockResolvedValue(1);

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.user.id).toBe(10);
      expect(response.body.stats).toEqual({
        trips_as_driver: 5,
        completed_trips_as_driver: 3,
        trips_as_passenger: 4,
        completed_trips_as_passenger: 2,
        vehicles_count: 1,
      });
    });

    it("debería devolver 500 si falla getProfile", async () => {
      vi.spyOn(User, "findByPk").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(500);
    });
  });

  describe("PATCH /api/auth/phone", () => {
    it("debería rechazar teléfonos inválidos con HTTP 400", async () => {
      const response = await request(app)
        .patch("/api/auth/phone")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ phone_number: "123" });

      expect(response.status).toBe(400);
    });

    it("debería actualizar el teléfono correctamente (HTTP 200)", async () => {
      const updateSpy = vi
        .spyOn(User, "update")
        .mockResolvedValue([1] as unknown as [number]);

      const response = await request(app)
        .patch("/api/auth/phone")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ phone_number: "4499876543" });

      expect(response.status).toBe(200);
      expect(response.body.phone_number).toBe("4499876543");
      expect(updateSpy).toHaveBeenCalledWith(
        { phone_number: "4499876543" },
        { where: { id: 10 } }
      );
    });

    it("debería devolver 500 si falla updatePhone", async () => {
      vi.spyOn(User, "update").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .patch("/api/auth/phone")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ phone_number: "4499876543" });

      expect(response.status).toBe(500);
    });
  });

  describe("PATCH /api/auth/profile", () => {
    it("debería devolver 400 con datos de perfil inválidos", async () => {
      const response = await request(app)
        .patch("/api/auth/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          first_name: "",
          last_name: "Delgado",
          phone_number: "1234",
        });

      expect(response.status).toBe(400);
    });

    it("debería devolver 404 si el usuario no existe", async () => {
      vi.spyOn(User, "findByPk").mockResolvedValue(null);

      const response = await request(app)
        .patch("/api/auth/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          first_name: "Diego",
          last_name: "Delgado",
          phone_number: "4491234567",
        });

      expect(response.status).toBe(404);
    });

    it("debería actualizar perfil de conductor incluyendo license_number en mayúsculas y refrescar JWT (HTTP 200)", async () => {
      const updateMock = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(User, "findByPk")
        .mockResolvedValueOnce({
          id: 11,
          is_driver: true,
          update: updateMock,
        } as unknown as User)
        .mockResolvedValueOnce({
          id: 11,
          first_name: "Ana María",
          last_name: "López",
          uaa_email: "conductor@edu.uaa.mx",
          phone_number: "4495556677",
          license_number: "LIC-9988",
          is_driver: true,
        } as unknown as User);

      const response = await request(app)
        .patch("/api/auth/profile")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          first_name: " Ana María ",
          last_name: " López ",
          phone_number: "4495556677",
          license_number: "lic-9988",
        });

      expect(response.status).toBe(200);
      expect(response.body.token).toBeTypeOf("string");
      expect(updateMock).toHaveBeenCalledWith({
        first_name: "Ana María",
        last_name: "López",
        phone_number: "4495556677",
        license_number: "LIC-9988",
      });
    });

    it("debería devolver 500 si falla updateProfile", async () => {
      vi.spyOn(User, "findByPk").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .patch("/api/auth/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          first_name: "Diego",
          last_name: "Delgado",
          phone_number: "4491234567",
        });

      expect(response.status).toBe(500);
    });
  });

  describe("AuthService.signToken", () => {
    it("debería lanzar error si JWT_SECRET no está definido", () => {
      const originalSecret = process.env.JWT_SECRET;
      delete process.env.JWT_SECRET;

      try {
        const authService = new AuthService();
        expect(() =>
          authService.signToken({
            id: 1,
            uaa_email: "diego@edu.uaa.mx",
            is_driver: false,
          })
        ).toThrow("JWT_SECRET");
      } finally {
        process.env.JWT_SECRET = originalSecret;
      }
    });
  });
});