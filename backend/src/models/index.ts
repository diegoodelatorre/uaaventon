import User, { type IUser } from "./User.js";
import Vehicle, { type IVehicle } from "./Vehicle.js";
import Trip, { type ITrip } from "./Trip.js";
import TripPassenger, { type ITripPassenger } from "./TripPassenger.js";
import Rating, { type IRating } from "./Rating.js";

// Relation User - Vehicle (1:N)
User.hasMany(Vehicle, { foreignKey: "user_id", as: "vehicles" });
Vehicle.belongsTo(User, { foreignKey: "user_id", as: "owner" });

// Relation User - Trips as driver (1:N)
User.hasMany(Trip, { foreignKey: "driver_id", as: "drivenTrips" });
Trip.belongsTo(User, { foreignKey: "driver_id", as: "driver" });

// Relation Vehicle - Trips (1:N)
Vehicle.hasMany(Trip, { foreignKey: "vehicle_id", as: "trips" });
Trip.belongsTo(Vehicle, { foreignKey: "vehicle_id", as: "vehicle" });

// Relation Trip - TripPassenger (1:N)
Trip.hasMany(TripPassenger, { foreignKey: "trip_id", as: "passengers" });
TripPassenger.belongsTo(Trip, { foreignKey: "trip_id", as: "trip" });

// Relation User - TripPassenger (passenger of a trip)
TripPassenger.belongsTo(User, { foreignKey: "user_id", as: "passenger" });

// Relation Trip - Rating & User - Rating (US17)
Trip.hasMany(Rating, { foreignKey: "trip_id", as: "ratings" });
Rating.belongsTo(Trip, { foreignKey: "trip_id", as: "trip" });
Rating.belongsTo(User, { foreignKey: "rater_id", as: "rater" });
Rating.belongsTo(User, { foreignKey: "rated_user_id", as: "ratedUser" });

export {
  User,
  Vehicle,
  Trip,
  TripPassenger,
  Rating,
  type IUser,
  type IVehicle,
  type ITrip,
  type ITripPassenger,
  type IRating,
};