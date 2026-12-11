import { MongoMemoryReplSet } from "mongodb-memory-server";

export function createTestMongoServer() {
  return MongoMemoryReplSet.create({
    binary: { version: "7.0.29" },
    replSet: {
      count: 1,
      args: ["--setParameter", "enableTestCommands=1"],
    },
  });
}
