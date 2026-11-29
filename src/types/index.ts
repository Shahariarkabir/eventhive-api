// The two roles a user can have (Module 2-2: union types)
export type TRole = "attendee" | "organizer";

// Same idea as USER_ROLE in the Module 9 class code
export const USER_ROLE = {
  attendee: "attendee",
  organizer: "organizer",
} as const;

// One validation problem, for example { field: "email", message: "Email is required" }
export type TFieldError = {
  field: string;
  message: string;
};

// The logged-in user that the auth middleware puts on req.user
export type TAuthUser = {
  id: number;
  role: TRole;
};
