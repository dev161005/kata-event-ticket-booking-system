import { MongoMemoryServer } from "mongodb-memory-server";

export function createTestMongoServer() {
  return MongoMemoryServer.create({
    binary: { version: "7.0.29" },
  });
}
