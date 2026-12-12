import { Pool } from "pg";

import config from "../../config";
import { DatabaseConnectionException } from "../../util/exceptions/databaseException";
import logger from "../../util/logger";

export class ConnectionManager {
    private static pool: Pool | null = null;

    private constructor() {}

    public static async getConnection(): Promise<Pool> {
        if (this.pool === null) {
            if (!config.storage.postgres) {
                logger.error(
                    "PostgreSQL connection string DATABASE_URL not defined in the environment variables.",
                );
                throw new DatabaseConnectionException(
                    "PostgreSQL connection string DATABASE_URL not defined in the environment variables.",
                );
            }
            this.pool = new Pool({
                connectionString: config.storage.postgres,
            });
            this.pool.on("error", (err) => {
                logger.error("Unexpected error on idle PostgreSQL client", err);
            });
        }
        return this.pool;
    }
    public static async closeConnection(): Promise<void> {
        if (this.pool !== null) {
            await this.pool.end();
            this.pool = null;
        }
    }
}
