import type { TAuthUser } from "./index";

// Express's Request type has no "user" property, so we add it once here
// (Module 9-5: setting the namespace). After this, req.user works in strict mode.
declare global {
  namespace Express {
    interface Request {
      user?: TAuthUser;
    }
  }
}

export {};
