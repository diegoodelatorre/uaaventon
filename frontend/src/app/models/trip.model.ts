export interface TripRequest {
  vehicle_id: number;
  origin_point: string;
  destination_point: string;
  destination_lat?: number | null;
  destination_lng?: number | null;
  total_seats: number;
  price_per_seat: number;
  departure_datetime: string;
}

export interface TripDriver {
  id: number;
  first_name: string;
  last_name: string;
  driver_rating: string;
  phone_number?: string | null;
}

export interface TripVehicle {
  make: string;
  model: string;
  year: number;
  color: string;
  license_plate: string;
}

export interface TripPassengerUser {
  id: number;
  first_name: string;
  last_name: string;
  passenger_rating: string;
  phone_number?: string | null;
}

export interface TripPassengerItem {
  trip_id: number;
  user_id: number;
  request_status: 'pending' | 'accepted' | 'rejected' | 'canceled';
  passenger: TripPassengerUser;
}

export interface Trip {
  id: number;
  driver_id: number;
  vehicle_id: number;
  origin_point: string;
  destination_point: string;
  destination_lat?: number | string | null;
  destination_lng?: number | string | null;
  total_seats: number;
  available_seats: number;
  price_per_seat: string;
  departure_datetime: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'canceled';
  driver?: TripDriver;
  vehicle?: TripVehicle;
  is_booked?: boolean;
  is_owner?: boolean;
  passengers?: TripPassengerItem[];
}