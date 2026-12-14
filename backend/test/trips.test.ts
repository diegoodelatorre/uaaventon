import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import sequelize from "../src/conf/db.js";
import { Trip, TripPassenger, User, Vehicle } from "../src/models/index.js";

describe("Integration Tests - Trips (/api/trips)", () => {
  let driverToken: string;
  let passengerToken: string;

  beforeAll(() => {
    const secret = process.env.JWT_SECRET || "test_jwt_secret_uaaventon";
    process.env.JWT_SECRET = secret;

    driverToken = jwt.sign(
      { id: 2, uaa_email: "conductor@edu.uaa.mx", is_driver: true },
      secret,
      { expiresIn: "1h" }
    );

    passengerToken = jwt.sign(
      { id: 5, uaa_email: "pasajero@edu.uaa.mx", is_driver: false },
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

  describe("POST /api/trips", () => {
    const futureIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    it("debería rechazar latitud sin longitud con HTTP 400", async () => {
      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          origin_point: "UAA Norte",
          destination_point: "Centro",
          destination_lat: 21.91,
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain("latitud como la longitud");
    });

    it("debería rechazar fecha pasada o formato inválido con HTTP 400", async () => {
      const pastRes = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          origin_point: "UAA Norte",
          destination_point: "Centro",
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: new Date(Date.now() - 60_000).toISOString(),
        });
      expect(pastRes.status).toBe(400);

      const invalidDateRes = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          origin_point: "UAA Norte",
          destination_point: "Centro",
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: "not-a-date",
        });
      expect(invalidDateRes.status).toBe(400);
    });

    it("debería devolver 403 si el usuario ya no es conductor en BD", async () => {
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 2,
        is_driver: false,
      } as unknown as User);

      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          origin_point: "UAA Norte",
          destination_point: "Centro",
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(403);
    });

    it("debería devolver 403 si el conductor no tiene vehículos registrados", async () => {
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 2,
        is_driver: true,
      } as unknown as User);
      vi.spyOn(Vehicle, "findOne").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          origin_point: "UAA Norte",
          destination_point: "Centro",
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(403);
      expect(response.body.message).toContain("ningún vehículo registrado");
    });

    it("debería devolver 403 si el vehicle_id explícito no pertenece al conductor", async () => {
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 2,
        is_driver: true,
      } as unknown as User);
      vi.spyOn(Vehicle, "findOne").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          vehicle_id: 99,
          origin_point: "UAA Norte",
          destination_point: "Centro",
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(403);
      expect(response.body.message).toContain("no existe o no te pertenece");
    });

    it("debería devolver 409 si el conductor tiene una reserva activa como pasajero en ±20 min", async () => {
      mockTransaction();
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 2,
        is_driver: true,
      } as unknown as User);
      vi.spyOn(Vehicle, "findOne").mockResolvedValue({ id: 7 } as unknown as Vehicle);
      vi.spyOn(Trip, "findOne").mockResolvedValue(null);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 55,
      } as unknown as TripPassenger);

      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          vehicle_id: 7,
          origin_point: "UAA Norte",
          destination_point: "Centro",
          destination_lat: 21.88,
          destination_lng: -102.29,
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(409);
      expect(response.body.message).toContain("reserva activa");
    });

    it("debería publicar un viaje con coordenadas y vehículo explícito (HTTP 201)", async () => {
      mockTransaction();
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 2,
        is_driver: true,
      } as unknown as User);
      vi.spyOn(Vehicle, "findOne").mockResolvedValue({ id: 7 } as unknown as Vehicle);
      vi.spyOn(Trip, "findOne").mockResolvedValue(null);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue(null);
      const createSpy = vi
        .spyOn(Trip, "create")
        .mockResolvedValue({ id: 101 } as unknown as Trip);

      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          vehicle_id: 7,
          origin_point: "UAA Norte",
          destination_point: "Altaria",
          destination_lat: 21.9234,
          destination_lng: -102.2899,
          total_seats: 4,
          price_per_seat: 25,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(201);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          vehicle_id: 7,
          destination_lat: 21.9234,
          destination_lng: -102.2899,
        }),
        expect.any(Object)
      );
    });

    it("debería devolver 500 si ocurre error inesperado en publishTrip", async () => {
      vi.spyOn(User, "findByPk").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .post("/api/trips")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          origin_point: "UAA Norte",
          destination_point: "Centro",
          total_seats: 3,
          price_per_seat: 30,
          departure_datetime: futureIso,
        });

      expect(response.status).toBe(500);
    });
  });

  describe("GET /api/trips (searchTrips)", () => {
    it("debería buscar viajes con filtros de texto y marcar is_booked (HTTP 200)", async () => {
      vi.spyOn(Trip, "findAll").mockResolvedValue([
        { id: 1, toJSON: () => ({ id: 1, origin_point: "UAA Norte" }) },
        { id: 2, toJSON: () => ({ id: 2, origin_point: "UAA Norte" }) },
      ] as unknown as Trip[]);
      vi.spyOn(TripPassenger, "findAll").mockResolvedValue([
        { trip_id: 1 },
      ] as unknown as TripPassenger[]);

      const response = await request(app)
        .get("/api/trips?origin=UAA&destination=Centro")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        { id: 1, origin_point: "UAA Norte", is_booked: true },
        { id: 2, origin_point: "UAA Norte", is_booked: false },
      ]);
    });

    it("debería aceptar date (YYYY-MM-DD) futura y devolver [] para fechas pasadas", async () => {
      vi.spyOn(Trip, "findAll").mockResolvedValue([] as unknown as Trip[]);
      vi.spyOn(TripPassenger, "findAll").mockResolvedValue(
        [] as unknown as TripPassenger[]
      );

      const futureRes = await request(app)
        .get("/api/trips?date=2029-05-15")
        .set("Authorization", `Bearer ${passengerToken}`);
      expect(futureRes.status).toBe(200);

      const pastRes = await request(app)
        .get("/api/trips?date=2020-01-01")
        .set("Authorization", `Bearer ${passengerToken}`);
      expect(pastRes.status).toBe(200);
      expect(pastRes.body).toEqual([]);
    });

    it("debería aceptar dateFrom y dateTo válidos (incluso cuando dateFrom ya pasó)", async () => {
      vi.spyOn(Trip, "findAll").mockResolvedValue([] as unknown as Trip[]);
      vi.spyOn(TripPassenger, "findAll").mockResolvedValue(
        [] as unknown as TripPassenger[]
      );

      const from = new Date(Date.now() - 60_000).toISOString();
      const to = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      const response = await request(app)
        .get(`/api/trips?dateFrom=${encodeURIComponent(from)}&dateTo=${encodeURIComponent(to)}`)
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(200);
    });

    it("debería rechazar rangos y formatos de fecha inválidos con HTTP 400", async () => {
      const onlyFrom = await request(app)
        .get("/api/trips?dateFrom=2028-01-01T00:00:00.000Z")
        .set("Authorization", `Bearer ${passengerToken}`);
      expect(onlyFrom.status).toBe(400);

      const inverted = await request(app)
        .get("/api/trips?dateFrom=2028-01-10T00:00:00.000Z&dateTo=2028-01-05T00:00:00.000Z")
        .set("Authorization", `Bearer ${passengerToken}`);
      expect(inverted.status).toBe(400);

      const badFormat = await request(app)
        .get("/api/trips?date=2028/01/10")
        .set("Authorization", `Bearer ${passengerToken}`);
      expect(badFormat.status).toBe(400);

      const invalidCalendar = await request(app)
        .get("/api/trips?date=2028-02-31")
        .set("Authorization", `Bearer ${passengerToken}`);
      expect(invalidCalendar.status).toBe(400);
    });

    it("debería devolver 500 si falla searchTrips", async () => {
      vi.spyOn(Trip, "findAll").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .get("/api/trips")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(500);
    });
  });

  describe("GET /api/trips/:id", () => {
    it("debería devolver 400 con ID inválido y 404 si no existe", async () => {
      const badId = await request(app)
        .get("/api/trips/abc")
        .set("Authorization", `Bearer ${passengerToken}`);
      expect(badId.status).toBe(400);

      vi.spyOn(Trip, "findOne").mockResolvedValue(null);
      const notFound = await request(app)
        .get("/api/trips/999")
        .set("Authorization", `Bearer ${passengerToken}`);
      expect(notFound.status).toBe(404);
    });

    it("debería ocultar el teléfono del conductor si el usuario no es dueño ni pasajero reservado", async () => {
      vi.spyOn(Trip, "findOne").mockResolvedValue({
        id: 1,
        driver_id: 2,
        toJSON: () => ({
          id: 1,
          driver_id: 2,
          driver: {
            id: 2,
            first_name: "Ana",
            last_name: "López",
            driver_rating: 4.9,
            phone_number: "4491112233",
          },
        }),
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue(null);

      const response = await request(app)
        .get("/api/trips/1")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.is_owner).toBe(false);
      expect(response.body.is_booked).toBe(false);
      expect(response.body.driver.phone_number).toBeUndefined();
    });

    it("debería incluir el teléfono del conductor si el pasajero ya tiene reserva confirmada", async () => {
      vi.spyOn(Trip, "findOne").mockResolvedValue({
        id: 1,
        driver_id: 2,
        toJSON: () => ({
          id: 1,
          driver_id: 2,
          driver: {
            id: 2,
            first_name: "Ana",
            last_name: "López",
            driver_rating: 4.9,
            phone_number: "4491112233",
          },
        }),
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 1,
        user_id: 5,
        request_status: "accepted",
      } as unknown as TripPassenger);

      const response = await request(app)
        .get("/api/trips/1")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.is_booked).toBe(true);
      expect(response.body.driver.phone_number).toBe("4491112233");
    });

    it("debería devolver 500 si falla getTripById", async () => {
      vi.spyOn(Trip, "findOne").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .get("/api/trips/1")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(500);
    });
  });

  describe("GET /api/trips/my-trips", () => {
    it("debería devolver los viajes publicados del conductor (HTTP 200)", async () => {
      vi.spyOn(Trip, "findAll").mockResolvedValue([
        { id: 10, driver_id: 2 },
      ] as unknown as Trip[]);

      const response = await request(app)
        .get("/api/trips/my-trips")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
    });

    it("debería devolver 500 si falla getMyPublishedTrips", async () => {
      vi.spyOn(Trip, "findAll").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .get("/api/trips/my-trips")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(response.status).toBe(500);
    });
  });

  describe("PATCH /api/trips/:id/complete", () => {
    it("debería devolver 400 con ID inválido y 404 si no existe", async () => {
      const badId = await request(app)
        .patch("/api/trips/0/complete")
        .set("Authorization", `Bearer ${driverToken}`);
      expect(badId.status).toBe(400);

      vi.spyOn(Trip, "findByPk").mockResolvedValue(null);
      const notFound = await request(app)
        .patch("/api/trips/99/complete")
        .set("Authorization", `Bearer ${driverToken}`);
      expect(notFound.status).toBe(404);
    });

    it("debería devolver 403 si otro conductor intenta finalizar el viaje", async () => {
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 99,
        is_enabled: true,
        status: "scheduled",
      } as unknown as Trip);

      const response = await request(app)
        .patch("/api/trips/1/complete")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(response.status).toBe(403);
    });

    it("debería devolver 409 si el viaje ya está cancelado/finalizado o faltan minutos para los 20 min", async () => {
      vi.spyOn(Trip, "findByPk").mockResolvedValueOnce({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "canceled",
      } as unknown as Trip);

      const badStatus = await request(app)
        .patch("/api/trips/1/complete")
        .set("Authorization", `Bearer ${driverToken}`);
      expect(badStatus.status).toBe(409);

      vi.spyOn(Trip, "findByPk").mockResolvedValueOnce({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        departure_datetime: new Date(Date.now() - 5 * 60 * 1000),
      } as unknown as Trip);

      const tooEarly = await request(app)
        .patch("/api/trips/1/complete")
        .set("Authorization", `Bearer ${driverToken}`);
      expect(tooEarly.status).toBe(409);
      expect(tooEarly.body.message).toContain("20 minutos");
    });

    it("debería finalizar el viaje tras 20 minutos de la salida (HTTP 200)", async () => {
      const updateMock = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        departure_datetime: new Date(Date.now() - 30 * 60 * 1000),
        update: updateMock,
      } as unknown as Trip);

      const response = await request(app)
        .patch("/api/trips/1/complete")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(response.status).toBe(200);
      expect(updateMock).toHaveBeenCalledWith({ status: "completed" });
    });

    it("debería devolver 500 si falla completeTrip", async () => {
      vi.spyOn(Trip, "findByPk").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .patch("/api/trips/1/complete")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(response.status).toBe(500);
    });
  });

  describe("PATCH /api/trips/:id/cancel", () => {
    it("debería devolver 400 con ID inválido y 404 si no existe", async () => {
      const badId = await request(app)
        .patch("/api/trips/abc/cancel")
        .set("Authorization", `Bearer ${driverToken}`);
      expect(badId.status).toBe(400);

      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue(null);
      const notFound = await request(app)
        .patch("/api/trips/99/cancel")
        .set("Authorization", `Bearer ${driverToken}`);
      expect(notFound.status).toBe(404);
    });

    it("debería devolver 403 si no es el conductor y 409 si no está scheduled", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValueOnce({
        id: 1,
        driver_id: 88,
        is_enabled: true,
        status: "scheduled",
      } as unknown as Trip);

      const forbidden = await request(app)
        .patch("/api/trips/1/cancel")
        .set("Authorization", `Bearer ${driverToken}`);
      expect(forbidden.status).toBe(403);

      vi.spyOn(Trip, "findByPk").mockResolvedValueOnce({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);

      const conflict = await request(app)
        .patch("/api/trips/1/cancel")
        .set("Authorization", `Bearer ${driverToken}`);
      expect(conflict.status).toBe(409);
    });

    it("debería cancelar sin penalización con más de 2 horas de anticipación (HTTP 200)", async () => {
      mockTransaction();
      const tripUpdate = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        departure_datetime: new Date(Date.now() + 5 * 60 * 60 * 1000),
        update: tripUpdate,
      } as unknown as Trip);

      const response = await request(app)
        .patch("/api/trips/1/cancel")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(response.status).toBe(200);
      expect(response.body.penalty_applied).toBe(false);
      expect(tripUpdate).toHaveBeenCalledWith(
        { status: "canceled" },
        expect.any(Object)
      );
    });

    it("debería cancelar aplicando penalización de -0.5 estrellas con menos de 2 horas (HTTP 200)", async () => {
      mockTransaction();
      const tripUpdate = vi.fn().mockResolvedValue(undefined);
      const driverUpdate = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
        departure_datetime: new Date(Date.now() + 30 * 60 * 1000),
        update: tripUpdate,
      } as unknown as Trip);
      vi.spyOn(User, "findByPk").mockResolvedValue({
        id: 2,
        driver_rating: 4.0,
        update: driverUpdate,
      } as unknown as User);

      const response = await request(app)
        .patch("/api/trips/1/cancel")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(response.status).toBe(200);
      expect(response.body.penalty_applied).toBe(true);
      expect(driverUpdate).toHaveBeenCalledWith(
        { driver_rating: 3.5 },
        expect.any(Object)
      );
    });

    it("debería devolver 500 si falla cancelTrip", async () => {
      vi.spyOn(sequelize, "transaction").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .patch("/api/trips/1/cancel")
        .set("Authorization", `Bearer ${driverToken}`);

      expect(response.status).toBe(500);
    });
  });
});