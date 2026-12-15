import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import sequelize from "../src/conf/db.js";
import { Rating, Trip, TripPassenger, User } from "../src/models/index.js";

describe("Integration Tests - Ratings (/api/trips/:id/rate, /rate-passenger, /api/ratings)", () => {
  let passengerToken: string;
  let driverToken: string;
  let otherDriverToken: string;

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

    otherDriverToken = jwt.sign(
      { id: 9, uaa_email: "otroconductor@edu.uaa.mx", is_driver: true },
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

  describe("POST /api/trips/:id/rate", () => {
    it("debería rechazar sin token (401), puntaje fuera de rango (400) e ID inválido (400)", async () => {
      const noAuth = await request(app)
        .post("/api/trips/1/rate")
        .send({ score: 5 });
      expect(noAuth.status).toBe(401);

      const badScore = await request(app)
        .post("/api/trips/1/rate")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ score: 6 });
      expect(badScore.status).toBe(400);

      const badId = await request(app)
        .post("/api/trips/abc/rate")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ score: 5 });
      expect(badId.status).toBe(400);
    });

    it("debería devolver 404 si el viaje no existe o está deshabilitado", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/trips/99/rate")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ score: 5 });

      expect(response.status).toBe(404);
    });

    it("debería devolver 409 si el viaje no está finalizado", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/trips/1/rate")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ score: 5 });

      expect(response.status).toBe(409);
      expect(response.body.message).toContain("ya han finalizado");
    });

    it("debería devolver 403 si el conductor intenta calificarse a sí mismo", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/trips/1/rate")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ score: 5 });

      expect(response.status).toBe(403);
      expect(response.body.message).toContain("calificarte a ti mismo");
    });

    it("debería devolver 403 si el usuario no asistió al viaje", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/trips/1/rate")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ score: 5 });

      expect(response.status).toBe(403);
    });

    it("debería devolver 409 si el pasajero ya calificó este viaje", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 1,
        user_id: 5,
        request_status: "accepted",
      } as unknown as TripPassenger);
      vi.spyOn(Rating, "findOne").mockResolvedValue({ id: 1 } as unknown as Rating);

      const response = await request(app)
        .post("/api/trips/1/rate")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ score: 5 });

      expect(response.status).toBe(409);
    });

    it("debería registrar la calificación y recalcular el promedio del conductor (HTTP 201)", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 1,
        user_id: 5,
        request_status: "accepted",
      } as unknown as TripPassenger);
      vi.spyOn(Rating, "findOne").mockResolvedValue(null);
      vi.spyOn(Rating, "create").mockResolvedValue({ id: 10 } as unknown as Rating);
      vi.spyOn(Rating, "findAll").mockResolvedValue([
        { score: 5 },
        { score: 4 },
      ] as unknown as Rating[]);
      const userUpdate = vi
        .spyOn(User, "update")
        .mockResolvedValue([1] as unknown as [number]);

      const response = await request(app)
        .post("/api/trips/1/rate")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ score: 5 });

      expect(response.status).toBe(201);
      expect(response.body.driver_rating).toBe("4.50");
      expect(userUpdate).toHaveBeenCalledWith(
        { driver_rating: 4.5 },
        expect.objectContaining({ where: { id: 2 } })
      );
    });

    it("debería devolver 409 en error único de BD y 500 en error inesperado", async () => {
      vi.spyOn(sequelize, "transaction").mockRejectedValueOnce({
        parent: { code: "ER_DUP_ENTRY" },
      });

      const dup = await request(app)
        .post("/api/trips/1/rate")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ score: 4 });
      expect(dup.status).toBe(409);

      vi.spyOn(sequelize, "transaction").mockRejectedValueOnce(
        new Error("DB error")
      );
      vi.spyOn(console, "error").mockImplementation(() => {});

      const err500 = await request(app)
        .post("/api/trips/1/rate")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ score: 4 });
      expect(err500.status).toBe(500);
    });
  });

  describe("POST /api/trips/:id/rate-passenger", () => {
    it("debería rechazar sin token (401), sin rol de conductor (403) y datos inválidos (400)", async () => {
      const noAuth = await request(app)
        .post("/api/trips/1/rate-passenger")
        .send({ passenger_id: 5, score: 5 });
      expect(noAuth.status).toBe(401);

      const notDriver = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${passengerToken}`)
        .send({ passenger_id: 5, score: 5 });
      expect(notDriver.status).toBe(403);

      const badPassengerId = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 0, score: 5 });
      expect(badPassengerId.status).toBe(400);

      const badScore = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 5, score: 0 });
      expect(badScore.status).toBe(400);

      const badTripId = await request(app)
        .post("/api/trips/abc/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 5, score: 5 });
      expect(badTripId.status).toBe(400);
    });

    it("debería devolver 404 si el viaje no existe o está deshabilitado", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/trips/99/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 5, score: 5 });

      expect(response.status).toBe(404);
    });

    it("debería devolver 403 si otro conductor intenta calificar pasajeros de un viaje ajeno", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${otherDriverToken}`)
        .send({ passenger_id: 5, score: 5 });

      expect(response.status).toBe(403);
      expect(response.body.message).toContain("Solo el conductor de este viaje");
    });

    it("debería devolver 409 si el viaje no está finalizado", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "scheduled",
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 5, score: 5 });

      expect(response.status).toBe(409);
      expect(response.body.message).toContain("ya han finalizado");
    });

    it("debería devolver 403 si el conductor intenta calificarse a sí mismo", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);

      const response = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 2, score: 5 });

      expect(response.status).toBe(403);
      expect(response.body.message).toContain("calificarte a ti mismo");
    });

    it("debería devolver 403 si el usuario indicado no fue pasajero confirmado del viaje", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue(null);

      const response = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 5, score: 5 });

      expect(response.status).toBe(403);
      expect(response.body.message).toContain("pasajeros confirmados");
    });

    it("debería devolver 409 si el conductor ya calificó a ese pasajero en el mismo viaje", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 1,
        user_id: 5,
        request_status: "accepted",
      } as unknown as TripPassenger);
      vi.spyOn(Rating, "findOne").mockResolvedValue({ id: 2 } as unknown as Rating);

      const response = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 5, score: 4 });

      expect(response.status).toBe(409);
      expect(response.body.message).toContain("Ya has calificado a este pasajero");
    });

    it("debería calificar al pasajero y recalcular su passenger_rating (HTTP 201)", async () => {
      mockTransaction();
      vi.spyOn(Trip, "findByPk").mockResolvedValue({
        id: 1,
        driver_id: 2,
        is_enabled: true,
        status: "completed",
      } as unknown as Trip);
      vi.spyOn(TripPassenger, "findOne").mockResolvedValue({
        trip_id: 1,
        user_id: 5,
        request_status: "accepted",
      } as unknown as TripPassenger);
      vi.spyOn(Rating, "findOne").mockResolvedValue(null);
      const createSpy = vi
        .spyOn(Rating, "create")
        .mockResolvedValue({ id: 12 } as unknown as Rating);
      vi.spyOn(Rating, "findAll").mockResolvedValue([
        { score: 5 },
        { score: 4 },
      ] as unknown as Rating[]);
      const userUpdate = vi
        .spyOn(User, "update")
        .mockResolvedValue([1] as unknown as [number]);

      const response = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 5, score: 4 });

      expect(response.status).toBe(201);
      expect(response.body.passenger_rating).toBe("4.50");
      expect(createSpy).toHaveBeenCalledWith(
        { trip_id: 1, rater_id: 2, rated_user_id: 5, score: 4 },
        expect.any(Object)
      );
      expect(userUpdate).toHaveBeenCalledWith(
        { passenger_rating: 4.5 },
        expect.objectContaining({ where: { id: 5 } })
      );
    });

    it("debería devolver 409 en error único de BD y 500 en error inesperado", async () => {
      vi.spyOn(sequelize, "transaction").mockRejectedValueOnce({
        name: "SequelizeUniqueConstraintError",
      });

      const dup = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 5, score: 4 });
      expect(dup.status).toBe(409);

      vi.spyOn(sequelize, "transaction").mockRejectedValueOnce(
        new Error("DB error")
      );
      vi.spyOn(console, "error").mockImplementation(() => {});

      const err500 = await request(app)
        .post("/api/trips/1/rate-passenger")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({ passenger_id: 5, score: 4 });
      expect(err500.status).toBe(500);
    });
  });

  describe("GET /api/ratings/my-given", () => {
    it("debería devolver las calificaciones emitidas con rated_user_id (HTTP 200)", async () => {
      vi.spyOn(Rating, "findAll").mockResolvedValue([
        { trip_id: 1, rated_user_id: 2, score: 5 },
      ] as unknown as Rating[]);

      const response = await request(app)
        .get("/api/ratings/my-given")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual([{ trip_id: 1, rated_user_id: 2, score: 5 }]);
    });

    it("debería devolver 500 si falla getMyGivenRatings", async () => {
      vi.spyOn(Rating, "findAll").mockRejectedValue(new Error("DB error"));
      vi.spyOn(console, "error").mockImplementation(() => {});

      const response = await request(app)
        .get("/api/ratings/my-given")
        .set("Authorization", `Bearer ${passengerToken}`);

      expect(response.status).toBe(500);
    });
  });
});