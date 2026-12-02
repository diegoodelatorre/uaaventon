export interface TripRequest {
  origin_point: string;
  destination_point: string;
  total_seats: number;
  price_per_seat: number;
  departure_datetime: string;
}

export interface TripDriver {
  id: number;
  first_name: string;
  last_name: string;
  driver_rating: string;
}

export interface TripVehicle {
  make: string;
  model: string;
  year: number;
  color: string;
  license_plate: string;
}

export interface Trip {
  id: number;
  driver_id: number;
  vehicle_id: number;
  origin_point: string;
  destination_point: string;
  total_seats: number;
  available_seats: number;
  price_per_seat: string;
  departure_datetime: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'canceled';
  driver?: TripDriver;
  vehicle?: TripVehicle;
}