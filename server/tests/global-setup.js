import { createTestMongoServer } from "./helpers/mongo-server.js";

export default async function setup(project) {
  const mongoServer = await createTestMongoServer();
  project.provide("mongoBaseUri", mongoServer.getUri());

  return async () => {
    await mongoServer.stop();
  };
}
