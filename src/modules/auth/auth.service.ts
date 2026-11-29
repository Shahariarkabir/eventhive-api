import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { pool } from "../../config/db";
import config from "../../config/env";
import AppError from "../../utils/AppError";
import type { ILoginPayload, ISignupPayload, IUserRow } from "./auth.interface";

// Signup: hash the password, save the user, return the user WITHOUT the password
const signupUser = async (payload: ISignupPayload) => {
  const { name, email, password, role } = payload;

  // Check first so we can answer 409 with a clear message
  const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [email]);
  if (existing.rowCount && existing.rowCount > 0) {
    throw new AppError(409, "Email is already registered");
  }

  // Module 8-8: bcrypt with 10 salt rounds (the assignment allows 8 to 12)
  const hashedPassword = await bcrypt.hash(password, 10);

  // RETURNING lists the columns we want back, so the password never leaves the database
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, hashedPassword, role ?? "attendee"],
  );

  return result.rows[0];
};

// Login: find the user, compare the password, create a JWT
const loginUser = async (payload: ILoginPayload) => {
  const { email, password } = payload;

  const result = await pool.query<IUserRow>(`SELECT * FROM users WHERE email = $1`, [email]);
  const user = result.rows[0];

  // Same message for "no such email" and "wrong password", so nobody can guess which emails exist
  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }
  const isPasswordMatched = await bcrypt.compare(password, user.password);
  if (!isPasswordMatched) {
    throw new AppError(401, "Invalid email or password");
  }

  // Module 8-9: the token payload is exactly { id, role }, as the assignment says
  const token = jwt.sign({ id: user.id, role: user.role }, config.jwt_secret, {
    expiresIn: config.jwt_expires_in as SignOptions["expiresIn"],
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

export const authService = {
  signupUser,
  loginUser,
};
