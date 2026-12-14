describe('UAAventón E2E - Profile View, Editing & Navbar Identity Sync', () => {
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

  it('muestra estadísticas del perfil, guarda cambios y actualiza el nombre en la navbar inmediatamente', () => {
    const initialToken = createMockJwt({
      id: 10,
      uaa_email: 'diego@edu.uaa.mx',
      is_driver: true,
      first_name: 'Diego',
      last_name: 'Delgado',
    });

    const refreshedToken = createMockJwt({
      id: 10,
      uaa_email: 'diego@edu.uaa.mx',
      is_driver: true,
      first_name: 'Alejandro',
      last_name: 'Torre',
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
          license_number: 'LIC-100',
          is_driver: true,
          is_verified: true,
          driver_rating: '4.85',
          passenger_rating: '5.00',
          created_at: '2026-01-15T12:00:00.000Z',
        },
        stats: {
          trips_as_driver: 6,
          completed_trips_as_driver: 4,
          trips_as_passenger: 3,
          completed_trips_as_passenger: 2,
          vehicles_count: 1,
        },
      },
    }).as('getProfile');

    cy.intercept('PATCH', '**/api/auth/profile', (req) => {
      expect(req.body.first_name).to.equal('Alejandro');
      req.reply({
        statusCode: 200,
        body: {
          message: 'Perfil actualizado exitosamente',
          token: refreshedToken,
          user: {
            id: 10,
            first_name: 'Alejandro',
            last_name: 'Torre',
            uaa_email: 'diego@edu.uaa.mx',
            phone_number: '4497654321',
            license_number: 'LIC-200',
            is_driver: true,
            is_verified: true,
            driver_rating: '4.85',
            passenger_rating: '5.00',
            created_at: '2026-01-15T12:00:00.000Z',
          },
        },
      });
    }).as('updateProfile');

    cy.visit('/profile', {
      onBeforeLoad(win) {
        win.localStorage.setItem('uaaventon_token', initialToken);
      },
    });

    cy.wait('@getProfile');
    cy.contains('4.85').should('be.visible');
    cy.get('header').contains('Diego').should('be.visible');

    cy.get('input[formControlName="first_name"]').clear().type('Alejandro');
    cy.get('input[formControlName="last_name"]').clear().type('Torre');
    cy.get('input[formControlName="phone_number"]').clear().type('4497654321');
    cy.get('input[formControlName="license_number"]').clear().type('LIC-200');
    cy.contains('button', 'Guardar cambios').click();

    cy.wait('@updateProfile');
    cy.contains('Perfil actualizado exitosamente').should('be.visible');

    cy.scrollTo('top');
    cy.get('header').contains('Alejandro').should('be.visible');
    cy.get('header').contains('AT').should('be.visible');
  });
});