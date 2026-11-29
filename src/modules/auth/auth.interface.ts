import type { TRole } from "../../types";

// What signup needs (role is optional, Module 1-8)
export interface ISignupPayload {
  name: string;
  email: string;
  password: string;
  role?: TRole;
}

export interface ILoginPayload {
  email: string;
  password: string;
}

// A row from the users table, including the hashed password.
// The password is only used inside the service and never sent back.
export interface IUserRow {
  id: number;
  name: string;
  email: string;
  password: string;
  role: TRole;
  created_at: Date;
  updated_at: Date;
}
