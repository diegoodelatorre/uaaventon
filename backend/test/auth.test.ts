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

    it("debería rechazar un usuario ya registrado (HTTP 400)", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 1,
        uaa_email: "diego@edu.uaa.mx",
      } as unknown as User);

      const response = await request(app).post("/api/auth/register").send({
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
        phone_number: "4491234567",
        password: "Password123",
      });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("El usuario ya está registrado");
    });

    it("debería registrar un estudiante válido y devolver HTTP 201", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue(null);
      vi.spyOn(User, "create").mockResolvedValue({
        id: 1,
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
      } as unknown as User);

      const response = await request(app).post("/api/auth/register").send({
        first_name: "Diego",
        last_name: "Delgado",
        uaa_email: "diego@edu.uaa.mx",
        phone_number: "4491234567",
        password: "Password123",
      });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe("Usuario registrado exitosamente");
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

    it("debería iniciar sesión y devolver un token JWT válido (HTTP 200)", async () => {
      vi.spyOn(User, "findOne").mockResolvedValue({
        id: 10,
        uaa_email: "diego@edu.uaa.mx",
        password_hash: validPasswordHash,
        is_driver: false,
        is_enabled: true,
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
});