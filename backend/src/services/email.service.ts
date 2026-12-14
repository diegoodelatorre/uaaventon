function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export class EmailService {
  private readonly brevoEndpoint = "https://api.brevo.com/v3/smtp/email";

  public async sendVerificationEmail(
    toEmail: string,
    firstName: string,
    rawToken: string
  ): Promise<void> {
    if (process.env.NODE_ENV === "test") {
      return;
    }

    const apiKey = process.env.EMAIL_API_KEY;
    const emailFrom = process.env.EMAIL_FROM;
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:4200";

    if (!apiKey || !emailFrom) {
      throw new Error("EMAIL_API_KEY o EMAIL_FROM no están configurados");
    }

    const cleanFrontendUrl = frontendUrl.replace(/\/+$/, "");
    const verificationLink = `${cleanFrontendUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;

    const safeFirstName = escapeHtml(firstName);

    const htmlContent = `
      <div style="font-family: 'Inter', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background-color: #F8FAFC; color: #0F172A;">
        <div style="background-color: #FFFFFF; border-radius: 16px; border: 1px solid #E2E8F0; padding: 32px;">
          <div style="margin-bottom: 24px;">
            <span style="display: inline-block; background-color: #00468C; color: #FFFFFF; font-weight: 800; font-size: 16px; padding: 8px 14px; border-radius: 10px;">
              UAAventón
            </span>
          </div>
          <h1 style="font-size: 22px; font-weight: 800; margin: 0 0 12px; color: #0F172A;">
            Verifica tu correo institucional
          </h1>
          <p style="font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 24px;">
            Hola <strong>${safeFirstName}</strong>, gracias por registrarte en UAAventón. Para activar tu cuenta y confirmar que eres estudiante de la UAA, haz clic en el siguiente botón:
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${verificationLink}" style="display: inline-block; background-color: #00468C; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 14px; padding: 14px 28px; border-radius: 12px;">
              Verificar mi cuenta
            </a>
          </div>
          <p style="font-size: 12px; line-height: 1.5; color: #64748B; margin: 0 0 12px;">
            Este enlace es de un solo uso y expirará en <strong>24 horas</strong>. Si el botón no funciona, copia y pega esta dirección en tu navegador:
          </p>
          <p style="font-size: 12px; word-break: break-all; color: #0052A5; margin: 0 0 24px;">
            ${verificationLink}
          </p>
          <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 20px 0;" />
          <p style="font-size: 11px; color: #94A3B8; margin: 0;">
            Si no creaste una cuenta en UAAventón, puedes ignorar este mensaje.
          </p>
        </div>
      </div>
    `;

    const response = await fetch(this.brevoEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: "UAAventón",
          email: emailFrom,
        },
        to: [{ email: toEmail, name: firstName }],
        subject: "Verifica tu cuenta institucional — UAAventón",
        htmlContent,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("Error de Brevo al enviar correo:", response.status, errorBody);
      throw new Error("EMAIL_SEND_FAILED");
    }
  }
}