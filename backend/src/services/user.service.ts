import { User, type IUser } from "../models/index.js";

export class UserService {
  public async create(userData: IUser): Promise<User> {
    return await User.create({
      first_name: userData.first_name,
      last_name: userData.last_name,
      uaa_email: userData.uaa_email,
      phone_number: userData.phone_number ?? null,
      password_hash: userData.password_hash,
    });
  }

  public async findByEmail(uaa_email: string): Promise<User | null> {
    return await User.findOne({
      where: { uaa_email },
    });
  }

  public async findById(id: number): Promise<User | null> {
    return await User.findByPk(id, {
      attributes: { exclude: ["password_hash", "license_number"] }
    });
  }

  public async updatePhone(id: number, phone_number: string): Promise<void> {
    await User.update(
      { phone_number },
      { where: { id } }
    );
  }
}