import { afterEach, describe, expect, it, vi } from "vitest";
import { EmailService } from "../src/services/email.service.js";

describe("Unit Tests - EmailService", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("no debería llamar a Brevo cuando NODE_ENV es test", async () => {
    process.env.NODE_ENV = "test";
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const service = new EmailService();
    await service.sendVerificationEmail("diego@edu.uaa.mx", "Diego", "tok123");

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("debería lanzar error si faltan EMAIL_API_KEY o EMAIL_FROM", async () => {
    process.env.NODE_ENV = "development";
    delete process.env.EMAIL_API_KEY;
    delete process.env.EMAIL_FROM;

    const service = new EmailService();
    await expect(
      service.sendVerificationEmail("diego@edu.uaa.mx", "Diego", "tok123")
    ).rejects.toThrow("EMAIL_API_KEY o EMAIL_FROM");
  });

  it("debería escapar HTML peligroso en firstName y enviar la petición a Brevo", async () => {
    process.env.NODE_ENV = "production";
    process.env.EMAIL_API_KEY = "test_brevo_key";
    process.env.EMAIL_FROM = "noreply@uaaventon.mx";
    process.env.FRONTEND_URL = "https://uaaventon-web.onrender.com///";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      text: async () => "{}",
    });
    vi.stubGlobal("fetch", fetchMock);

    const service = new EmailService();
    await service.sendVerificationEmail(
      "diego@edu.uaa.mx",
      `<script>alert("xss")</script> & 'test'`,
      "raw+token"
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as { htmlContent: string };

    expect(body.htmlContent).not.toContain("<script>");
    expect(body.htmlContent).toContain(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;"
    );
    expect(body.htmlContent).toContain(
      "https://uaaventon-web.onrender.com/verify-email?token=raw%2Btoken"
    );
  });

  it("debería lanzar EMAIL_SEND_FAILED si Brevo responde con error", async () => {
    process.env.NODE_ENV = "production";
    process.env.EMAIL_API_KEY = "test_brevo_key";
    process.env.EMAIL_FROM = "noreply@uaaventon.mx";
    vi.spyOn(console, "error").mockImplementation(() => {});

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => "Bad request",
      })
    );

    const service = new EmailService();
    await expect(
      service.sendVerificationEmail("diego@edu.uaa.mx", "Diego", "tok123")
    ).rejects.toThrow("EMAIL_SEND_FAILED");
  });
});