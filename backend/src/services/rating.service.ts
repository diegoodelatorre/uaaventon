import { Op } from "sequelize";
import sequelize from "../conf/db.js";
import { Rating, Trip, TripPassenger, User } from "../models/index.js";

export class RatingError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "RatingError";
    this.statusCode = statusCode;
  }
}

export class RatingService {
  public async rateDriver(
    tripId: number,
    raterId: number,
    score: number
  ): Promise<string> {
    return await sequelize.transaction(async (t) => {
      const trip = await Trip.findByPk(tripId, { transaction: t });

      if (!trip || !trip.is_enabled) {
        throw new RatingError(404, "Viaje no encontrado");
      }

      if (trip.status !== "completed") {
        throw new RatingError(
          409,
          "Solo puedes calificar viajes que ya han finalizado"
        );
      }

      if (trip.driver_id === raterId) {
        throw new RatingError(403, "No puedes calificarte a ti mismo");
      }

      const passengerRecord = await TripPassenger.findOne({
        where: {
          trip_id: tripId,
          user_id: raterId,
          request_status: "accepted",
        },
        transaction: t,
      });

      if (!passengerRecord) {
        throw new RatingError(
          403,
          "Solo los pasajeros que asistieron a este viaje pueden calificar al conductor"
        );
      }

      const existingRating = await Rating.findOne({
        where: {
          trip_id: tripId,
          rater_id: raterId,
          rated_user_id: trip.driver_id,
        },
        transaction: t,
      });

      if (existingRating) {
        throw new RatingError(
          409,
          "Ya has calificado al conductor de este viaje"
        );
      }

      await Rating.create(
        {
          trip_id: tripId,
          rater_id: raterId,
          rated_user_id: trip.driver_id,
          score,
        },
        { transaction: t }
      );

      const allRatings = await Rating.findAll({
        where: { rated_user_id: trip.driver_id },
        attributes: ["score"],
        include: [
          {
            model: Trip,
            as: "trip",
            required: true,
            attributes: [],
            where: { driver_id: trip.driver_id },
          },
        ],
        transaction: t,
      });

      const sum = allRatings.reduce((acc, item) => acc + Number(item.score), 0);
      const average = Number((sum / allRatings.length).toFixed(2));

      await User.update(
        { driver_rating: average },
        {
          where: { id: trip.driver_id },
          transaction: t,
        }
      );

      return average.toFixed(2);
    });
  }

  public async ratePassenger(
    tripId: number,
    driverId: number,
    passengerId: number,
    score: number
  ): Promise<string> {
    return await sequelize.transaction(async (t) => {
      const trip = await Trip.findByPk(tripId, { transaction: t });

      if (!trip || !trip.is_enabled) {
        throw new RatingError(404, "Viaje no encontrado");
      }

      if (trip.driver_id !== driverId) {
        throw new RatingError(
          403,
          "Solo el conductor de este viaje puede calificar a sus pasajeros"
        );
      }

      if (trip.status !== "completed") {
        throw new RatingError(
          409,
          "Solo puedes calificar pasajeros de viajes que ya han finalizado"
        );
      }

      if (passengerId === driverId) {
        throw new RatingError(403, "No puedes calificarte a ti mismo");
      }

      const passengerRecord = await TripPassenger.findOne({
        where: {
          trip_id: tripId,
          user_id: passengerId,
          request_status: "accepted",
          is_enabled: true,
        },
        transaction: t,
      });

      if (!passengerRecord) {
        throw new RatingError(
          403,
          "Solo puedes calificar a pasajeros confirmados que asistieron a este viaje"
        );
      }

      const existingRating = await Rating.findOne({
        where: {
          trip_id: tripId,
          rater_id: driverId,
          rated_user_id: passengerId,
        },
        transaction: t,
      });

      if (existingRating) {
        throw new RatingError(
          409,
          "Ya has calificado a este pasajero en este viaje"
        );
      }

      await Rating.create(
        {
          trip_id: tripId,
          rater_id: driverId,
          rated_user_id: passengerId,
          score,
        },
        { transaction: t }
      );

      const allRatings = await Rating.findAll({
        where: { rated_user_id: passengerId },
        attributes: ["score"],
        include: [
          {
            model: Trip,
            as: "trip",
            required: true,
            attributes: [],
            where: { driver_id: { [Op.ne]: passengerId } },
          },
        ],
        transaction: t,
      });

      const sum = allRatings.reduce((acc, item) => acc + Number(item.score), 0);
      const average = Number((sum / allRatings.length).toFixed(2));

      await User.update(
        { passenger_rating: average },
        {
          where: { id: passengerId },
          transaction: t,
        }
      );

      return average.toFixed(2);
    });
  }

  public async getMyGivenRatings(raterId: number): Promise<Rating[]> {
    return await Rating.findAll({
      where: { rater_id: raterId },
      attributes: ["trip_id", "rated_user_id", "score"],
    });
  }
}