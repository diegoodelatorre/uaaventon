import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import sequelize from "../src/conf/db.js";
import { Trip, TripPassenger, User, Vehicle } from "../src/models/index.js";

describe("Integration Tests - JWT Enforcement & Bookings (/api/trips, /api/bookings)", () => {
  let passengerToken: string;
  let driverToken: string;

  beforeAll(() => {
    const secret = process.env.JWT_SECRET || "test_jwt_secret_uaaventon";
    process.env.JWT_SECRET = secret;

    passengerToken = jwt.sign(
      { id: 5, uaa_email: "pasajero@edu.uaa.mx", is_driver: false },
      secret,
      { expiresIn: "1h" }
    );

    driverToken = jwt.sign(
      { id: 2, uaa_email: "conductor@edu.uaa.mx", is_driver: true },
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

  describe("JWT & Role Enforcement (HTTP 401 / 403)", () => {
    it("debería devolver 401 al consultar GET /api/trips sin token", async () => {
      const response = await request(app).get("/api/trips");
      expect(response.status).toBe(401);
    });

    it("debería devolver 401 al enviar POST /api/bookings con token inválido", async () => {
      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", "Bearer token_falso_invalido")
        .send({ trip_id: 1 });

      expect(response.status).toBe(401);
    });

    it("debería devolver 403 si un pasajero intenta acceder a POST /api/trips", async () => {
      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({
          origin_point: "Acceso Norte UAA",
          destination_point: "Centro",
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: "2027-01-10T14:00:00.000Z",
        });

      expect(response.status).toBe(403);
    });

    it("debería devolver 403 si un pasajero intenta acceder a GET /api/auth/driver-check", async () => {
      const response = await request(app)
        .get("/api/auth/driver-check")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(403);
    });

    it("debería permitir acceso a GET /api/auth/driver-check con token de conductor (HTTP 200)", async () => {
      const response = await request(app)
        .get("/api/auth/driver-check")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(response.status).toBe(200);
      expect(response.body.user.is_driver).toBe(true);
    });
  });

  describe("POST /api/bookings (US08)", () => {
    const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

    it("debería devolver 400 si trip_id es inválido", async () => {
      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: "abc" });

      expect(response.status).toBe(400);
    });

    it("debería devolver 404 si el viaje no existe", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: 999 });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Viaje no encontrado");
    });

    it("debería devolver 409 si el viaje ya pasó o no está programado", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        available_seats: 2,
        departure_datetime: pastDate,
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "Este viaje ya no está disponible para reservas"
      );
    });

    it("debería devolver 403 si el conductor intenta reservar su propio viaje", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        available_seats: 2,
        departure_datetime: futureDate,
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        "No puedes reservar un lugar en tu propio viaje"
      );
    });

    it("debería devolver 409 si el viaje está lleno (available_seats <= 0)", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        available_seats: 0,
        departure_datetime: futureDate,
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "Viaje lleno: ya no hay asientos disponibles"
      );
    });

    it("debería devolver 409 si el pasajero ya reservó en el mismo viaje", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        available_seats: 2,
        departure_datetime: futureDate,
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 1,
        user_id: 5,
        request_status: "accepted",
      } as unknown as TripPassenger);

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "Ya tienes un asiento reservado en este viaje"
      );
    });

    it("debería reservar un asiento exitosamente y decrementar available_seats (HTTP 201)", async () => {
      mockTransaction();
      const decrementMock = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        available_seats: 2,
        departure_datetime: futureDate,
        decrement: decrementMock,
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue(null);
      vi.spyOn(Trip, "findOne").mockResolvedValue(null);
      const createBookingMock = vi
        .spyOn(TripPassenger, "create")
        .mockResolvedValue({
          trip_id: 1,
          user_id: 5,
          request_status: "accepted",
        } as unknown as TripPassenger);

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe("Asiento reservado exitosamente");
      expect(createBookingMock).toHaveBeenCalledWith(
        { trip_id: 1, user_id: 5, request_status: "accepted" },
        expect.objectContaining({ transaction: expect.any(Object) })
      );
      expect(decrementMock).toHaveBeenCalledWith(
        "available_seats",
        expect.objectContaining({ by: 1 })
      );
    });

    it("debería devolver 409 si el pasajero ya tiene otra reserva activa dentro de ±20 minutos", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        available_seats: 2,
        departure_datetime: futureDate,
      } as unknown as Trip);
      vi.spyOn(Trip, "findOne").mockResolvedValue(null);
      vi.spyOn(TripPassenger, "findOne")
        .mockResolvedValueOnce(null) // misma reserva
        .mockResolvedValueOnce({ trip_id: 99 } as unknown as TripPassenger); // conflicto ±20 min

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(409);
      expect(response.body.message).toContain("Conflicto de horario");
    });

    it("debería devolver 409 si el usuario ya publicó un viaje como conductor dentro de ±20 minutos", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 99,
        is_enabled: true,
        status: "scheduled",
        available_seats: 2,
        departure_datetime: futureDate,
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue(null);
      vi.spyOn(Trip, "findOne").mockResolvedValue({
        id: 50,
        departure_datetime: futureDate,
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(409);
      expect(response.body.message).toContain("viaje publicado");
    });
  });

  describe("Schedule Conflict on POST /api/trips & JSON Error Handlers (US23)", () => {
    const futureIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    it("debería devolver 409 al publicar un viaje si el conductor ya tiene otro en ±20 minutos", async () => {
      mockTransaction();
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 2,
        is_driver: true,
      } as unknown as User);
      vi.spyOn(Vehicle, "findOne").mockResolvedValue({
        id: 10,
      } as unknown as Vehicle);
      vi.spyOn(Trip, "findOne").mockResolvedValue({
        id: 77,
        departure_datetime: futureIso,
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          origin_point: "Acceso Norte UAA",
          destination_point: "Centro",
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(409);
      expect(response.body.message).toContain("Conflicto de horario");
    });

    it("debería devolver 201 al publicar un viaje sin conflictos en ±20 minutos", async () => {
      mockTransaction();
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 2,
        is_driver: true,
      } as unknown as User);
      vi.spyOn(Vehicle, "findOne").mockResolvedValue({
        id: 10,
      } as unknown as Vehicle);
      vi.spyOn(Trip, "findOne").mockResolvedValue(null);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue(null);
      vi.spyOn(Trip, "create").mockResolvedValue({ id: 88 } as unknown as Trip);

      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          origin_point: "Acceso Norte UAA",
          destination_point: "Centro",
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe("Viaje publicado exitosamente");
    });

    it("debería devolver 404 en JSON para rutas inexistentes bajo /api", async () => {
      const response = await request(app).get("/api/ruta-inexistente");
      expect(response.status).toBe(404);
      expect(response.body).toEqual({ message: "Ruta de API no encontrada" });
    });

    it("debería devolver 400 en JSON cuando el cuerpo tiene JSON malformado", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .set("Content-Type", "application/json")
        .send("{malformed_json");

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        "JSON malformado en el cuerpo de la petición"
      );
    });

    it("debería ignorar available_seats inyectado en POST /api/trips y usar total_seats", async () => {
      mockTransaction();
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 2,
        is_driver: true,
      } as unknown as User);
      vi.spyOn(Vehicle, "findOne").mockResolvedValue({
        id: 10,
      } as unknown as Vehicle);
      vi.spyOn(Trip, "findOne").mockResolvedValue(null);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue(null);
      const createSpy = vi
        .spyOn(Trip, "create")
        .mockResolvedValue({ id: 90 } as unknown as Trip);

      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          origin_point: "Acceso Norte UAA",
          destination_point: "Centro",
          total_seats: 3,
          available_seats: 99,
          price_per_seat: 30,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(201);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          total_seats: 3,
          available_seats: 3,
        }),
        expect.any(Object)
      );
    });
  });
});