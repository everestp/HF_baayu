
import "dotenv/config";

import app from "./app";
import { serverConfig } from "./config";
import logger from "./config/logger.config";

const startServer = (): void => {
  app.listen(serverConfig.PORT, () => {
    logger.info(`Server running on port ${serverConfig.PORT}`);
  });
};

startServer();
