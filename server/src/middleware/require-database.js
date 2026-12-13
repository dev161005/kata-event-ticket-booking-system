import { connectToDatabase } from "../config/database.js";

export async function requireDatabase(_request, response, next) {
  try {
    const connection = await connectToDatabase();
    await connection.db.admin().ping();
    return next();
  } catch {
    console.error("Database-dependent API request unavailable");
    return response.status(503).json({
      success: false,
      message: "Database is temporarily unavailable",
    });
  }
}
