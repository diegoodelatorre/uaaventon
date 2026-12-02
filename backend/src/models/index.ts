import User, { type IUser } from "./User.js";
import Vehicle, { type IVehicle } from "./Vehicle.js";
import Trip, { type ITrip } from "./Trip.js";
import TripPassenger, { type ITripPassenger } from "./TripPassenger.js";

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

export { User, Vehicle, Trip, TripPassenger, type IUser, type IVehicle, type ITrip, type ITripPassenger };