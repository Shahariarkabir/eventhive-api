import app from "./app";
import config from "./config/env";
import { initDB, pool } from "./config/db";

// Same order as the Module 9 class code: start listening right away,
// then check the database and create the tables (Module 8-2).
const main = async () => {
  app.listen(config.port, () => {
    console.log(`EventHive server is running on port ${config.port}`);
  });

  try {
    const result = await pool.query("SELECT NOW()");
    console.log("Database connected at:", result.rows[0]?.now);

    await initDB();
  } catch (error) {
    console.log("Failed to connect to the database", error);
  }
};

main();

// Vercel can also use the exported app directly as the request handler
export default app;
