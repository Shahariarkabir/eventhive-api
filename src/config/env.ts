import dotenv from "dotenv";
import path from "path";

// Read the .env file from the project folder (Module 7-10).
// quiet: true stops dotenv from printing a log line every time the server starts.
dotenv.config({ path: path.join(process.cwd(), ".env"), quiet: true });

// All settings in one place, so the rest of the code never reads process.env directly.
const config = {
  port: Number(process.env.PORT) || 5000,
  database_url: process.env.DATABASE_URL as string,
  jwt_secret: process.env.JWT_SECRET as string,
  jwt_expires_in: process.env.JWT_EXPIRES_IN || "7d",
};

export default config;
