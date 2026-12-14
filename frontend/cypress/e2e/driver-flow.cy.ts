describe('UAAventón E2E - Vehicle Registration & Trip Publishing (with ±20 min Conflict)', () => {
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

  it('permite registrar un vehículo, actualizar a conductor y publicar un viaje o ver conflicto de ±20 min', () => {
    const passengerToken = createMockJwt({
      id: 2,
      uaa_email: 'conductor@edu.uaa.mx',
      is_driver: false,
      first_name: 'Diego',
      last_name: 'Delgado',
    });

    const driverToken = createMockJwt({
      id: 2,
      uaa_email: 'conductor@edu.uaa.mx',
      is_driver: true,
      first_name: 'Diego',
      last_name: 'Delgado',
    });

    const registeredVehicle = {
      id: 10,
      make: 'Nissan',
      model: 'Versa',
      year: 2024,
      color: 'Gris',
      license_plate: 'AAA-123-B',
    };

    let vehiclesList: (typeof registeredVehicle)[] = [];

    cy.intercept('GET', '**/api/vehicles', (req) => {
      req.reply({ statusCode: 200, body: vehiclesList });
    }).as('getVehicles');

    cy.intercept('POST', '**/api/vehicles', (req) => {
      vehiclesList = [registeredVehicle];
      req.reply({
        statusCode: 201,
        body: {
          message: 'Vehículo registrado y perfil actualizado a conductor',
          token: driverToken,
        },
      });
    }).as('registerVehicle');

    cy.visit('/vehicle-register', {
      onBeforeLoad(win) {
        win.localStorage.setItem('uaaventon_token', passengerToken);
      },
    });

    cy.wait('@getVehicles');
    cy.get('input[formControlName="license_number"]').type('LIC-12345');
    cy.get('input[formControlName="make"]').type('Nissan');
    cy.get('input[formControlName="model"]').type('Versa');
    cy.get('input[formControlName="color"]').type('Gris');
    cy.get('input[formControlName="license_plate"]').type('AAA-123-B');
    cy.get('input[formControlName="terms_accepted"]').check();
    cy.get('button[type="submit"]').click();

    cy.wait('@registerVehicle');
    cy.wait('@getVehicles');
    cy.contains('Vehículo registrado y perfil actualizado a conductor').should('be.visible');
    cy.contains('AAA-123-B').should('be.visible');

    // Publicar viaje con conflicto de horario (409)
    cy.intercept('POST', '**/api/trips', {
      statusCode: 409,
      body: {
        message:
          'Conflicto de horario: ya tienes un viaje publicado dentro de un rango de 20 minutos respecto a esa hora de salida.',
      },
    }).as('publishConflict');

    cy.contains('a', 'Ir a publicar viaje').click();
    cy.url().should('include', '/publish-trip');
    cy.wait('@getVehicles');

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const localDatetime = new Date(
      tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000
    )
      .toISOString()
      .slice(0, 16);

    cy.get('input[formControlName="origin_point"]').type('Acceso Norte UAA');
    cy.get('input[formControlName="destination_point"]').type('Altaria');
    cy.get('input[formControlName="departure_datetime"]').type(localDatetime);
    cy.get('button[type="submit"]').click();

    cy.wait('@publishConflict');
    cy.contains('Conflicto de horario').should('be.visible');

    // Publicar viaje exitoso (201)
    cy.intercept('POST', '**/api/trips', {
      statusCode: 201,
      body: { message: 'Viaje publicado exitosamente' },
    }).as('publishSuccess');

    cy.get('button[type="submit"]').click();
    cy.wait('@publishSuccess');
    cy.contains('Viaje publicado exitosamente').should('be.visible');
  });
});