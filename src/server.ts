import app from "./app";
import config from "./config/env";
import { ensureDB } from "./config/db";

// Same idea as the Module 9 class code: start listening right away,
// then check the database and create the tables (Module 8-2).
const main = async () => {
  app.listen(config.port, () => {
    console.log(`EventHive server is running on port ${config.port}`);
  });

  // On our own computer, check the database at startup so a wrong DATABASE_URL
  // shows up immediately. On Vercel the server can be paused right after it starts,
  // so there the first API request creates the tables instead (see app.ts).
  if (!process.env.VERCEL) {
    try {
      await ensureDB();
    } catch (error) {
      console.log("Failed to connect to the database", error);
    }
  }
};

main();

// Vercel uses the exported app directly as the request handler
export default app;
