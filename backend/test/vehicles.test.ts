import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import sequelize from "../src/conf/db.js";
import { User, Vehicle } from "../src/models/index.js";

describe("Integration Tests - Vehicles (/api/vehicles)", () => {
  let passengerToken: string;

  beforeAll(() => {
    const secret = process.env.JWT_SECRET || "test_jwt_secret_uaaventon";
    process.env.JWT_SECRET = secret;

    passengerToken = jwt.sign(
      {
        id: 5,
        uaa_email: "pasajero@edu.uaa.mx",
        is_driver: false,
        first_name: "Diego",
        last_name: "Delgado",
      },
      secret,
      { expiresIn: "1h" }
    );
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const mockTransaction = () => {
    vi.spyOn(sequelize, "transaction").mockImplementation(
      (async (callback: (t: unknown) => Promise<unknown>) => {
        const fakeTx = { LOCK: { UPDATE: "UPDATE" } };
        return await callback(fakeTx);
      }) as typeof sequelize.transaction
    );
  };

  describe("GET /api/vehicles", () => {
    it("debería devolver 401 sin token", async () => {
      const response = await request(app).get("/api/vehicles");
      expect(response.status).toBe(401);
    });

    it("debería listar los vehículos activos del usuario (HTTP 200)", async () => {
      vi.spyOn(Vehicle, "findAll").mockResolvedValue([
        {
          id: 1,
          make: "Nissan",
          model: "Versa",
          year: 2024,
          color: "Gris",
          license_plate: "AAA-123-B",
        },
      ] as unknown as Vehicle[]);

      const response = await request(app)
        .get("/api/vehicles")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0].license_plate).toBe("AAA-123-B");
    });

    it("debería devolver 500 si falla la consulta de vehículos", async () => {
      vi.spyOn(Vehicle, "findAll").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .get("/api/vehicles")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(500);
    });
  });

  describe("POST /api/vehicles", () => {
    const validPayload = {
      make: "Nissan",
      model: "Versa",
      year: 2024,
      color: "Gris",
      license_plate: "aaa-123-b",
      license_number: "LIC-98765",
    };

    it("debería rechazar datos inválidos con HTTP 400", async () => {
      const response = await request(app)
        .post("/api/vehicles")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({
          make: "",
          model: "Versa",
          year: 1900,
          color: "Gris",
          license_plate: "!!",
        });

      expect(response.status).toBe(400);
    });

    it("debería devolver 404 si el usuario no existe", async () => {
      mockTransaction();
      vi.spyOn(User, "findByPk").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/vehicles")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send(validPayload);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Usuario no encontrado");
    });

    it("debería devolver 400 si es el primer vehículo y no se envía licencia", async () => {
      mockTransaction();
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 5,
        license_number: null,
      } as unknown as User);

      const response = await request(app)
        .post("/api/vehicles")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({
          make: "Nissan",
          model: "Versa",
          year: 2024,
          color: "Gris",
          license_plate: "AAA-123-B",
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain("número de licencia es obligatorio");
    });

    it("debería registrar el primer vehículo, activar is_driver y devolver nuevo JWT (HTTP 201)", async () => {
      mockTransaction();
      const userUpdate = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 5,
        license_number: null,
        update: userUpdate,
      } as unknown as User);
      const createSpy = vi
        .spyOn(Vehicle, "create")
        .mockResolvedValue({ id: 1 } as unknown as Vehicle);

      const response = await request(app)
        .post("/api/vehicles")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send(validPayload);

      expect(response.status).toBe(201);
      expect(response.body.token).toBeTypeOf("string");
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 5,
          license_plate: "AAA-123-B",
        }),
        expect.any(Object)
      );
      expect(userUpdate).toHaveBeenCalledWith(
        { is_driver: true, license_number: "LIC-98765" },
        expect.any(Object)
      );
    });

    it("debería permitir registrar un segundo vehículo sin enviar licencia si el usuario ya tiene una (HTTP 201)", async () => {
      mockTransaction();
      const userUpdate = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 5,
        license_number: "LIC-EXISTING",
        update: userUpdate,
      } as unknown as User);
      vi.spyOn(Vehicle, "create").mockResolvedValue({ id: 2 } as unknown as Vehicle);

      const response = await request(app)
        .post("/api/vehicles")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({
          make: "Mazda",
          model: "3",
          year: 2023,
          color: "Rojo",
          license_plate: "BBB-456-C",
        });

      expect(response.status).toBe(201);
      expect(userUpdate).toHaveBeenCalledWith(
        { is_driver: true },
        expect.any(Object)
      );
    });

    it("debería devolver 409 si la placa ya está registrada", async () => {
      vi.spyOn(sequelize, "transaction").mockRejectedValue({
        name: "SequelizeUniqueConstraintError",
      });

      const response = await request(app)
        .post("/api/vehicles")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send(validPayload);

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "Esa placa ya está registrada en el sistema"
      );
    });

    it("debería devolver 500 ante un error inesperado en registerVehicle", async () => {
      vi.spyOn(sequelize, "transaction").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .post("/api/vehicles")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send(validPayload);

      expect(response.status).toBe(500);
    });
  });
});