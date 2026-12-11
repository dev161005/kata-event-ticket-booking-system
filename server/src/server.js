import app from "./app.js";
import { connectToDatabase } from "./config/database.js";
import { env } from "./config/env.js";

try {
  await connectToDatabase();
  app.listen(env.port, () => {
    console.log(`EventBook API listening on port ${env.port}`);
  });
} catch (error) {
  console.error(`Server startup failed: ${error.message}`);
  process.exitCode = 1;
}
