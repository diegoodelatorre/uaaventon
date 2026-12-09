import { User, type IUser } from "../models/index.js";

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
        exclude: [
          "password_hash",
          "license_number",
          "verification_token",
          "verification_expires",
        ],
      },
    });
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