describe('UAAventón E2E - My Trips (Cancel Penalty, Complete Trip & Star Rating)', () => {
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

  it('permite cancelar reserva con aviso de penalización, calificar viaje finalizado, finalizar viaje publicado y calificar al pasajero', () => {
    const driverToken = createMockJwt({
      id: 2,
      uaa_email: 'conductor@edu.uaa.mx',
      is_driver: true,
      first_name: 'Diego',
      last_name: 'Delgado',
    });

    const inOneHour = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const fortyMinAgo = new Date(Date.now() - 40 * 60 * 1000).toISOString();

    let bookings = [
      {
        trip_id: 101,
        user_id: 2,
        request_status: 'accepted',
        created_at: new Date().toISOString(),
        trip: {
          id: 101,
          driver_id: 9,
          vehicle_id: 3,
          origin_point: 'UAA Norte',
          destination_point: 'Centro',
          total_seats: 3,
          available_seats: 1,
          price_per_seat: '30.00',
          departure_datetime: inOneHour,
          status: 'scheduled',
          driver: {
            id: 9,
            first_name: 'Carlos',
            last_name: 'Ruiz',
            driver_rating: '4.80',
            phone_number: '4491112233',
          },
        },
      },
      {
        trip_id: 102,
        user_id: 2,
        request_status: 'accepted',
        created_at: new Date().toISOString(),
        trip: {
          id: 102,
          driver_id: 8,
          vehicle_id: 4,
          origin_point: 'UAA Sur',
          destination_point: 'Altaria',
          total_seats: 3,
          available_seats: 1,
          price_per_seat: '40.00',
          departure_datetime: fortyMinAgo,
          status: 'completed',
          driver: {
            id: 8,
            first_name: 'Sofía',
            last_name: 'Méndez',
            driver_rating: '4.90',
            phone_number: '4492223344',
          },
        },
      },
    ];

    let publishedTrips = [
      {
        id: 201,
        driver_id: 2,
        vehicle_id: 10,
        origin_point: 'UAA Norte',
        destination_point: 'Jesús María',
        total_seats: 3,
        available_seats: 2,
        price_per_seat: '35.00',
        departure_datetime: fortyMinAgo,
        status: 'scheduled',
        passengers: [
          {
            trip_id: 201,
            user_id: 5,
            request_status: 'accepted',
            passenger: {
              id: 5,
              first_name: 'Luis',
              last_name: 'Pérez',
              passenger_rating: '5.00',
              phone_number: '4493334455',
            },
          },
        ],
      },
    ];

    cy.intercept('GET', '**/api/bookings/my-bookings', (req) => {
      req.reply({ statusCode: 200, body: bookings });
    }).as('getMyBookings');

    cy.intercept('GET', '**/api/ratings/my-given', {
      statusCode: 200,
      body: [],
    }).as('getGivenRatings');

    cy.intercept('DELETE', '**/api/bookings/101', (req) => {
      bookings[0].request_status = 'canceled';
      req.reply({
        statusCode: 200,
        body: {
          message:
            'Reserva cancelada. Se aplicó una penalización de 0.5 estrellas por cancelar con menos de 2 horas de anticipación.',
          penalty_applied: true,
        },
      });
    }).as('cancelBooking');

    cy.intercept('POST', '**/api/trips/102/rate', {
      statusCode: 201,
      body: {
        message: 'Calificación registrada exitosamente',
        driver_rating: '4.95',
      },
    }).as('rateDriver');

    cy.intercept('GET', '**/api/trips/my-trips', (req) => {
      req.reply({ statusCode: 200, body: publishedTrips });
    }).as('getMyPublished');

    cy.intercept('PATCH', '**/api/trips/201/complete', (req) => {
      publishedTrips[0].status = 'completed';
      req.reply({
        statusCode: 200,
        body: { message: 'Viaje finalizado exitosamente' },
      });
    }).as('completeTrip');

    cy.intercept('POST', '**/api/trips/201/rate-passenger', (req) => {
      expect(req.body).to.deep.equal({ passenger_id: 5, score: 4 });
      req.reply({
        statusCode: 201,
        body: {
          message: 'Calificación al pasajero registrada exitosamente',
          passenger_rating: '4.50',
        },
      });
    }).as('ratePassenger');

    cy.visit('/my-trips', {
      onBeforeLoad(win) {
        win.localStorage.setItem('uaaventon_token', driverToken);
      },
    });

    cy.wait('@getMyBookings');
    cy.wait('@getGivenRatings');

    // 1. Cancelar reserva dentro de ventana de penalización (<2h)
    cy.contains('button', 'Cancelar reserva').click();
    cy.contains('-0.5 estrellas').should('be.visible');
    cy.contains('button', 'Sí, cancelar reserva').click();
    cy.wait('@cancelBooking');
    cy.contains('penalización de 0.5 estrellas').should('be.visible');

    // 2. Calificar viaje completado con 5 estrellas
    cy.get('button[aria-label="Calificar con 5 estrellas"]').click();
    cy.contains('button', 'Enviar calificación').click();
    cy.wait('@rateDriver');
    cy.contains('Tu calificación: 5/5').should('be.visible');

    // 3. Cambiar a pestaña de conductor y finalizar viaje
    cy.contains('button', 'Viajes Publicados').click();
    cy.wait('@getMyPublished');
    cy.contains('Luis Pérez').should('be.visible');
    cy.contains('button', 'Finalizar viaje').click();
    cy.contains('button', 'Sí, finalizar viaje').click();
    cy.wait('@completeTrip');
    cy.contains('Viaje finalizado exitosamente').should('be.visible');

    // 4. Calificar al pasajero del viaje recién finalizado
    cy.contains('Califica a Luis').should('be.visible');
    cy.get('button[aria-label="Calificar con 4 estrellas"]').click();
    cy.contains('button', 'Enviar calificación').click();
    cy.wait('@ratePassenger');
    cy.contains('Tu calificación: 4/5').should('be.visible');
    cy.contains('4.50').should('be.visible');
  });
});