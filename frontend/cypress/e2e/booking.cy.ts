describe('UAAventón E2E - Login, Search & Seat Booking Flow', () => {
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

  const mockTrip = {
    id: 1,
    driver_id: 2,
    vehicle_id: 1,
    origin_point: 'Acceso Norte UAA',
    destination_point: 'Rincón de Romos',
    total_seats: 3,
    available_seats: 2,
    price_per_seat: '35.00',
    departure_datetime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    status: 'scheduled',
    is_booked: false,
    is_owner: false,
    driver: {
      id: 2,
      first_name: 'Fabricio',
      last_name: 'Ávila',
      driver_rating: '4.90',
    },
    vehicle: {
      make: 'Nissan',
      model: 'Versa',
      year: 2024,
      color: 'Gris',
      license_plate: 'AAA-123-B',
    },
  };

  beforeEach(() => {
    cy.clearLocalStorage();
  });

  it('permite iniciar sesión, buscar un viaje y reservar un asiento exitosamente', () => {
    const token = createMockJwt({
      id: 5,
      uaa_email: 'pasajero@edu.uaa.mx',
      is_driver: false,
    });

    let isBooked = false;

    cy.intercept('POST', '**/api/auth/login', {
      statusCode: 200,
      body: {
        message: 'Inicio de sesión exitoso',
        token,
        user: { id: 5, uaa_email: 'pasajero@edu.uaa.mx', is_driver: false },
      },
    }).as('loginRequest');

    cy.intercept('GET', /\/api\/trips(\?.*)?$/, {
      statusCode: 200,
      body: [mockTrip],
    }).as('searchTripsRequest');

    cy.intercept('GET', '**/api/trips/1', (req) => {
      req.reply({
        statusCode: 200,
        body: {
          ...mockTrip,
          available_seats: isBooked ? 1 : 2,
          is_booked: isBooked,
          is_owner: false,
          driver: {
            ...mockTrip.driver,
            ...(isBooked ? { phone_number: '4491234567' } : {}),
          },
        },
      });
    }).as('tripDetailsRequest');

    cy.intercept('POST', '**/api/bookings', (req) => {
      expect(req.body).to.deep.equal({ trip_id: 1 });
      isBooked = true;
      req.reply({
        statusCode: 201,
        body: { message: 'Asiento reservado exitosamente' },
      });
    }).as('bookSeatRequest');

    // 1. login
    cy.visit('/login');
    cy.get('input[formControlName="uaa_email"]').type('pasajero@edu.uaa.mx');
    cy.get('input[formControlName="password"]').type('Password123');
    cy.get('button[type="submit"]').click();

    cy.wait('@loginRequest');
    cy.url().should('include', '/dashboard');

    // 2. buscar viaje y filtrar
    cy.contains('a', 'Buscar viaje').first().click();
    cy.url().should('include', '/search-trips');
    cy.wait('@searchTripsRequest');

    cy.get('input[formControlName="origin"]').type('Acceso Norte');
    cy.get('input[formControlName="destination"]').type('Rincón');
    cy.get('button[type="submit"]').click();
    cy.wait('@searchTripsRequest');

    cy.contains('Acceso Norte UAA').should('be.visible');
    cy.contains('Rincón de Romos').should('be.visible');
    cy.contains('Fabricio Ávila').should('be.visible');

    // 3. ver detalle y confirmar la reserva en el modal
    cy.contains('a', 'Ver detalle').click();
    cy.url().should('include', '/trips/1');
    cy.wait('@tripDetailsRequest');

    cy.contains('2 / 3').should('be.visible');
    cy.contains('button', 'Reservar asiento').click();

    cy.contains('¿Deseas apartar tu asiento?').should('be.visible');
    cy.contains('button', 'Confirmar asiento').click();
    cy.wait('@bookSeatRequest');
    cy.wait('@tripDetailsRequest');

    // 4. validar actualizacion en pantalla
    cy.contains('Asiento reservado exitosamente').should('be.visible');
    cy.contains('1 / 3').should('be.visible');
    cy.contains('Reserva confirmada').should('be.visible');
    cy.contains('a', 'Contactar por WhatsApp').should('be.visible');
  });

  it('muestra la etiqueta Viaje Lleno y deshabilita el botón cuando available_seats es 0', () => {
    const token = createMockJwt({
      id: 5,
      uaa_email: 'pasajero@edu.uaa.mx',
      is_driver: false,
    });

    cy.intercept('GET', '**/api/trips/2', {
      statusCode: 200,
      body: {
        ...mockTrip,
        id: 2,
        available_seats: 0,
        is_booked: false,
        is_owner: false,
      },
    }).as('fullTripRequest');

    cy.visit('/trips/2', {
      onBeforeLoad(win) {
        win.localStorage.setItem('uaaventon_token', token);
      },
    });

    cy.wait('@fullTripRequest');
    cy.contains('Viaje Lleno').should('be.visible');
    cy.contains('button', 'Viaje Lleno').should('be.disabled');
  });
});