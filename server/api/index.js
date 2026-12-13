import app from "../src/app.js";
import { connectToDatabase } from "../src/config/database.js";
import { validateEnvironment } from "../src/config/env.js";
import EmailLog from "../src/models/email-log.model.js";

let initializationPromise;

async function initialize() {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      validateEnvironment();
      await connectToDatabase();
      await EmailLog.init();
    })().catch((error) => {
      initializationPromise = undefined;
      throw error;
    });
  }
  await initializationPromise;
}

export default async function handler(request, response) {
  await initialize();
  return app(request, response);
}
