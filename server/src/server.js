import app from "./app.js";
import { connectToDatabase } from "./config/database.js";
import { env, validateEnvironment } from "./config/env.js";

try {
  validateEnvironment();
  await connectToDatabase();
  app.listen(env.port, () => {
    console.log(`EventBook API listening on port ${env.port}`);
  });
} catch (error) {
  console.error(`Server startup failed: ${error.message}`);
  process.exitCode = 1;
}
