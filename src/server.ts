import app from "./app";
import config from "./config/env";
import { initDB, pool } from "./config/db";

// Start-up order: check the database, create the tables, then start listening (Module 8-2).
const main = async () => {
  try {
    const result = await pool.query("SELECT NOW()");
    console.log("Database connected at:", result.rows[0]?.now);

    await initDB();

    app.listen(config.port, () => {
      console.log(`EventHive server is running on port ${config.port}`);
    });
  } catch (error) {
    console.log("Failed to connect to the database", error);
  }
};

main();
