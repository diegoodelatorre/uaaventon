import request from "supertest";
import { Router, type Request, type Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { Server } from "../src/server.js";
import { requireDriver, verifyToken } from "../src/middlewares/auth.middleware.js";

describe("Integration & Unit Tests - Server & Middlewares", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("debería responder en GET / con el mensaje de salud del servidor", async () => {
    const response = await request(app).get("/");
    expect(response.status).toBe(200);
    expect(response.text).toBe("Servidor de UAAventón funcionando correctamente");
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

  it("debería devolver 413 en JSON cuando el payload supera 100kb", async () => {
    const hugePayload = { data: "a".repeat(120 * 1024) };

    const response = await request(app)
      .post("/api/auth/login")
      .send(hugePayload);

    expect(response.status).toBe(413);
    expect(response.body.message).toContain("tamaño permitido");
  });

  it("debería configurar CORS_ORIGIN personalizado y ejecutar start() correctamente", async () => {
    process.env.CORS_ORIGIN = "http://localhost:4200, https://example.com";
    const router = Router();
    router.get("/ping", (_req, res) => {
      res.status(200).json({ ok: true });
    });

    const customServer = new Server({ port: 4001, routes: router });
    const res = await request(customServer.app)
      .get("/api/ping")
      .set("Origin", "https://example.com");

    expect(res.status).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBe("https://example.com");

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const listenSpy = vi
      .spyOn(customServer.app, "listen")
      .mockImplementation(((_port: number, cb?: () => void) => {
        cb?.();
        return {} as never;
      }) as unknown as typeof customServer.app.listen);

    customServer.start();
    expect(listenSpy).toHaveBeenCalledWith(4001, expect.any(Function));
    expect(logSpy).toHaveBeenCalledWith("server running on port: 4001");
  });

  it("debería manejar errores en verifyToken y requireDriver", () => {
    const createMockRes = () => {
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      };
      return res as unknown as Response & {
        status: ReturnType<typeof vi.fn>;
        json: ReturnType<typeof vi.fn>;
      };
    };

    const next = vi.fn();

    // Bearer sin token
    const resEmptyToken = createMockRes();
    verifyToken(
      { headers: { authorization: "Bearer " } } as Request,
      resEmptyToken,
      next
    );
    expect(resEmptyToken.status).toHaveBeenCalledWith(401);

    // JWT_SECRET no definido
    delete process.env.JWT_SECRET;
    const resNoSecret = createMockRes();
    verifyToken(
      { headers: { authorization: "Bearer some.token.here" } } as Request,
      resNoSecret,
      next
    );
    expect(resNoSecret.status).toHaveBeenCalledWith(500);

    // requireDriver sin req.user
    const resNoUser = createMockRes();
    requireDriver({} as Request, resNoUser, next);
    expect(resNoUser.status).toHaveBeenCalledWith(401);
  });
});