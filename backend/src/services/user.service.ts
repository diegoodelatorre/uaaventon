import {
  User,
  Trip,
  TripPassenger,
  Vehicle,
  type IUser,
} from "../models/index.js";

export interface UserStats {
  trips_as_driver: number;
  completed_trips_as_driver: number;
  trips_as_passenger: number;
  completed_trips_as_passenger: number;
  vehicles_count: number;
}

export interface UpdateProfileData {
  first_name: string;
  last_name: string;
  phone_number: string;
  license_number?: string | undefined;
}

const SAFE_PROFILE_EXCLUDE = [
  "password_hash",
  "verification_token",
  "verification_expires",
];

export class UserService {
  public async create(userData: IUser): Promise<User> {
    return await User.create({
      first_name: userData.first_name,
      last_name: userData.last_name,
      uaa_email: userData.uaa_email,
      phone_number: userData.phone_number ?? null,
      password_hash: userData.password_hash,
      is_verified: userData.is_verified ?? false,
      verification_token: userData.verification_token ?? null,
      verification_expires: userData.verification_expires ?? null,
    });
  }

  public async findByEmail(uaa_email: string): Promise<User | null> {
    return await User.findOne({
      where: { uaa_email },
    });
  }

  public async findById(id: number): Promise<User | null> {
    return await User.findByPk(id, {
      attributes: {
        exclude: SAFE_PROFILE_EXCLUDE,
      },
    });
  }

  public async getProfileWithStats(
    id: number
  ): Promise<{ user: User; stats: UserStats } | null> {
    const user = await this.findById(id);
    if (!user) {
      return null;
    }

    const [
      trips_as_driver,
      completed_trips_as_driver,
      trips_as_passenger,
      completed_trips_as_passenger,
      vehicles_count,
    ] = await Promise.all([
      Trip.count({
        where: { driver_id: id, is_enabled: true },
      }),
      Trip.count({
        where: { driver_id: id, status: "completed", is_enabled: true },
      }),
      TripPassenger.count({
        where: { user_id: id, request_status: "accepted", is_enabled: true },
      }),
      TripPassenger.count({
        where: { user_id: id, request_status: "accepted", is_enabled: true },
        include: [
          {
            model: Trip,
            as: "trip",
            where: { status: "completed", is_enabled: true },
            required: true,
          },
        ],
      }),
      Vehicle.count({
        where: { user_id: id, is_enabled: true },
      }),
    ]);

    return {
      user,
      stats: {
        trips_as_driver,
        completed_trips_as_driver,
        trips_as_passenger,
        completed_trips_as_passenger,
        vehicles_count,
      },
    };
  }

  public async updateProfile(
    id: number,
    data: UpdateProfileData
  ): Promise<User | null> {
    const user = await User.findByPk(id);
    if (!user) {
      return null;
    }

    const cleanLicense = data.license_number?.trim();
    const updatePayload: {
      first_name: string;
      last_name: string;
      phone_number: string;
      license_number?: string;
    } = {
      first_name: data.first_name.trim(),
      last_name: data.last_name.trim(),
      phone_number: data.phone_number.trim(),
    };

    if (user.is_driver && cleanLicense) {
      updatePayload.license_number = cleanLicense.toUpperCase();
    }

    await user.update(updatePayload);
    return await this.findById(id);
  }

  public async findByVerificationToken(hashedToken: string): Promise<User | null> {
    return await User.findOne({
      where: {
        verification_token: hashedToken,
        is_enabled: true,
      },
    });
  }

  public async verifyUserEmail(id: number): Promise<void> {
    await User.update(
      {
        is_verified: true,
        verification_token: null,
        verification_expires: null,
      },
      { where: { id } }
    );
  }

  public async updateVerificationToken(
    id: number,
    hashedToken: string,
    expiresAt: Date
  ): Promise<void> {
    await User.update(
      {
        verification_token: hashedToken,
        verification_expires: expiresAt,
      },
      { where: { id } }
    );
  }

  public async updatePhone(id: number, phone_number: string): Promise<void> {
    await User.update({ phone_number }, { where: { id } });
  }
}