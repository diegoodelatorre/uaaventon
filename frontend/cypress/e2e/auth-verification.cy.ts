describe('UAAventón E2E - Auth Guards, Registration & Explicit Email Verification', () => {
  const createMockJwt = (payload: Record<string, unknown>): string => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = btoa(
      JSON.stringify({
        ...payload,
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    );
    return `${header}.${body}.mock_signature`;
  };

  beforeEach(() => {
    cy.clearLocalStorage();
  });

  it('bloquea rutas protegidas sin sesión (authGuard) y redirige /login con sesión activa (guestGuard)', () => {
    cy.visit('/dashboard');
    cy.url().should('include', '/login');

    const token = createMockJwt({
      id: 10,
      uaa_email: 'diego@edu.uaa.mx',
      is_driver: false,
      first_name: 'Diego',
      last_name: 'Delgado',
    });

    cy.intercept('GET', '**/api/auth/me', {
      statusCode: 200,
      body: {
        user: {
          id: 10,
          first_name: 'Diego',
          last_name: 'Delgado',
          uaa_email: 'diego@edu.uaa.mx',
          phone_number: '4491234567',
          is_driver: false,
          is_verified: true,
          driver_rating: '0.00',
          passenger_rating: '5.00',
        },
      },
    });

    cy.visit('/login', {
      onBeforeLoad(win) {
        win.localStorage.setItem('uaaventon_token', token);
      },
    });
    cy.url().should('include', '/dashboard');
  });

  it('permite registrar cuenta institucional y muestra pantalla de confirmación de correo', () => {
    cy.intercept('POST', '**/api/auth/register', {
      statusCode: 201,
      body: {
        message:
          'Usuario registrado exitosamente. Revisa tu correo institucional para verificar tu cuenta.',
      },
    }).as('registerRequest');

    cy.visit('/register');
    cy.get('input[formControlName="first_name"]').type('Diego');
    cy.get('input[formControlName="last_name"]').type('Delgado');
    cy.get('input[formControlName="uaa_email"]').type('al123456@edu.uaa.mx');
    cy.get('input[formControlName="phone_number"]').type('4491234567');
    cy.get('input[formControlName="password"]').type('Password123');
    cy.get('button[type="submit"]').click();

    cy.wait('@registerRequest');
    cy.contains('¡Revisa tu correo institucional!').should('be.visible');
    cy.contains('al123456@edu.uaa.mx').should('be.visible');
  });

  it('bloquea login de cuenta no verificada (403) y exige clic explícito en /verify-email', () => {
    cy.intercept('POST', '**/api/auth/login', {
      statusCode: 403,
      body: {
        message: 'Debes verificar tu correo institucional antes de iniciar sesión',
        code: 'EMAIL_NOT_VERIFIED',
      },
    }).as('unverifiedLogin');

    cy.visit('/login');
    cy.get('input[formControlName="uaa_email"]').type('nuevo@edu.uaa.mx');
    cy.get('input[formControlName="password"]').type('Password123');
    cy.get('button[type="submit"]').click();

    cy.wait('@unverifiedLogin');
    cy.contains('Reenviar correo de verificación').should('be.visible');

    let verifyCalls = 0;
    cy.intercept('POST', '**/api/auth/verify-email', (req) => {
      verifyCalls++;
      expect(req.body).to.deep.equal({ token: 'tok_seguro_123' });
      req.reply({
        statusCode: 200,
        body: { message: 'Correo verificado exitosamente. Ya puedes iniciar sesión.' },
      });
    }).as('verifyEmailRequest');

    cy.visit('/verify-email?token=tok_seguro_123');
    cy.contains('Confirma tu correo institucional').should('be.visible');
    cy.wrap(null).then(() => {
      expect(verifyCalls).to.equal(0);
    });

    cy.contains('button', 'Activar mi cuenta').click();
    cy.wait('@verifyEmailRequest');
    cy.contains('¡Cuenta verificada!').should('be.visible');
  });
});