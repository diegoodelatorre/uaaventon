import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import sequelize from "../src/conf/db.js";
import { Trip, TripPassenger, User, Vehicle } from "../src/models/index.js";
import { BookingService } from "../src/services/booking.service.js";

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

  describe("POST /api/bookings", () => {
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

    it("debería reactivar una reserva previamente cancelada (HTTP 201)", async () => {
      mockTransaction();
      const decrementMock = vi.fn().mockResolvedValue(undefined);
      const updateBookingMock = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        available_seats: 2,
        departure_datetime: futureDate,
        decrement: decrementMock,
      } as unknown as Trip);
      vi.spyOn(Trip, "findOne").mockResolvedValue(null);
      vi.spyOn(TripPassenger, "findOne")
        .mockResolvedValueOnce({
          trip_id: 1,
          user_id: 5,
          request_status: "canceled",
          update: updateBookingMock,
        } as unknown as TripPassenger)
        .mockResolvedValueOnce(null);

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(201);
      expect(updateBookingMock).toHaveBeenCalledWith(
        { request_status: "accepted", is_enabled: true },
        expect.any(Object)
      );
      expect(decrementMock).toHaveBeenCalledTimes(1);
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
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ trip_id: 99 } as unknown as TripPassenger);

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

    it("debería devolver 409 en error de restricción única de BD (ER_DUP_ENTRY)", async () => {
      vi.spyOn(sequelize, "transaction").mockRejectedValue({
        name: "SequelizeUniqueConstraintError",
      });

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(409);
    });

    it("debería devolver 500 ante un error inesperado en createBooking", async () => {
      vi.spyOn(sequelize, "transaction").mockRejectedValue(
        new Error("Unexpected error")
      );
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .post("/api/bookings")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ trip_id: 1 });

      expect(response.status).toBe(500);
    });
  });

  describe("GET /api/bookings/my-bookings", () => {
    it("debería devolver las reservas del usuario autenticado (HTTP 200)", async () => {
      vi.spyOn(TripPassenger, "findAll").mockResolvedValue([
        { trip_id: 1, user_id: 5, request_status: "accepted" },
      ] as unknown as TripPassenger[]);

      const response = await request(app)
        .get("/api/bookings/my-bookings")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
    });

    it("debería devolver 500 si falla getMyBookings", async () => {
      vi.spyOn(TripPassenger, "findAll").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .get("/api/bookings/my-bookings")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(500);
    });
  });

  describe("DELETE /api/bookings/:tripId", () => {
    it("debería devolver 400 si tripId es inválido", async () => {
      const response = await request(app)
        .delete("/api/bookings/abc")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(400);
    });

    it("debería devolver 404 si la reserva no existe", async () => {
      mockTransaction();
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue(null);

      const response = await request(app)
        .delete("/api/bookings/10")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Reserva no encontrada");
    });

    it("debería devolver 409 si el viaje no está programado o fue deshabilitado", async () => {
      mockTransaction();
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 10,
        user_id: 5,
        request_status: "accepted",
      } as unknown as TripPassenger);
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 10,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);

      const response = await request(app)
        .delete("/api/bookings/10")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(409);
    });

    it("debería devolver 409 si ya pasó la hora de salida del viaje", async () => {
      mockTransaction();
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 10,
        user_id: 5,
        request_status: "accepted",
      } as unknown as TripPassenger);
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 10,
        is_enabled: true,
        status: "scheduled",
        departure_datetime: new Date(Date.now() - 5 * 60 * 1000),
      } as unknown as Trip);

      const response = await request(app)
        .delete("/api/bookings/10")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(409);
      expect(response.body.message).toContain("después de la hora de salida");
    });

    it("debería cancelar sin penalización si faltan más de 2 horas (HTTP 200)", async () => {
      mockTransaction();
      const bookingUpdate = vi.fn().mockResolvedValue(undefined);
      const tripUpdate = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 10,
        user_id: 5,
        request_status: "accepted",
        update: bookingUpdate,
      } as unknown as TripPassenger);
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 10,
        is_enabled: true,
        status: "scheduled",
        total_seats: 3,
        available_seats: 1,
        departure_datetime: new Date(Date.now() + 5 * 60 * 60 * 1000),
        update: tripUpdate,
      } as unknown as Trip);

      const response = await request(app)
        .delete("/api/bookings/10")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.penalty_applied).toBe(false);
      expect(bookingUpdate).toHaveBeenCalledWith(
        { request_status: "canceled" },
        expect.any(Object)
      );
      expect(tripUpdate).toHaveBeenCalledWith(
        { available_seats: 2 },
        expect.any(Object)
      );
    });

    it("debería cancelar aplicando penalización de -0.5 estrellas si faltan menos de 2 horas (HTTP 200)", async () => {
      mockTransaction();
      const bookingUpdate = vi.fn().mockResolvedValue(undefined);
      const tripUpdate = vi.fn().mockResolvedValue(undefined);
      const userUpdate = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 10,
        user_id: 5,
        request_status: "accepted",
        update: bookingUpdate,
      } as unknown as TripPassenger);
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 10,
        is_enabled: true,
        status: "scheduled",
        total_seats: 3,
        available_seats: 2,
        departure_datetime: new Date(Date.now() + 30 * 60 * 1000),
        update: tripUpdate,
      } as unknown as Trip);
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 5,
        passenger_rating: 4.5,
        update: userUpdate,
      } as unknown as User);

      const response = await request(app)
        .delete("/api/bookings/10")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.penalty_applied).toBe(true);
      expect(userUpdate).toHaveBeenCalledWith(
        { passenger_rating: 4 },
        expect.any(Object)
      );
    });

    it("debería devolver 500 si falla cancelBooking inesperadamente", async () => {
      vi.spyOn(sequelize, "transaction").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .delete("/api/bookings/10")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(500);
    });

    it("BookingService.cancelBooking debería rechazar tripId <= 0 directamente", async () => {
      mockTransaction();
      const service = new BookingService();
      await expect(service.cancelBooking(0, 5)).rejects.toThrow("ID de viaje inválido");
    });
  });

  describe("Schedule Conflict on POST /api/trips & Security Regression", () => {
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

    it("debería devolver 201 al publicar un viaje sin conflictos e ignorar available_seats inyectado", async () => {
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