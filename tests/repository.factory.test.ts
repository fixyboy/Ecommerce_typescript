import config from "../src/config";
import { ItemCategory } from "../src/model/iItem";
import {
    DBMode,
    RepositoryFactory,
} from "../src/repository/Repository.factory";
import { ConnectionManager } from "../src/repository/postgres/ConnectionManager";
import { OrderRepository as PostgresOrderRepository } from "../src/repository/postgres/Order.repository";
import { OrderRepository as SQLiteOrderRepository } from "../src/repository/sqlite/Order.repository";
import logger from "../src/util/logger";

const describeIfDb = config.storage.postgres ? describe : describe.skip;

jest.setTimeout(30_000); // a sleeping Neon database can take a few seconds to wake up

describe("RepositoryFactory", () => {
    beforeAll(() => {
        logger.silent = true;
    });
    afterAll(() => {
        logger.silent = false;
    });

    it("builds the SQLite cake order repository", async () => {
        const repository = await RepositoryFactory.create(
            DBMode.SQLITE,
            ItemCategory.CAKE,
        );
        expect(repository).toBeInstanceOf(SQLiteOrderRepository);
    });

    it("refuses a category SQLite doesn't support", async () => {
        await expect(
            RepositoryFactory.create(DBMode.SQLITE, ItemCategory.BOOK),
        ).rejects.toThrow('SQLite has no "book" repository yet');
    });

    it("refuses an unknown storage mode", async () => {
        await expect(
            RepositoryFactory.create("mongo" as DBMode, ItemCategory.CAKE),
        ).rejects.toThrow('Unknown storage mode "mongo"');
    });

    describeIfDb("with Postgres", () => {
        afterAll(async () => {
            await ConnectionManager.closeConnection(); // otherwise Jest never exits
        });

        it.each([ItemCategory.CAKE, ItemCategory.BOOK, ItemCategory.TOY])(
            "builds a working %s order repository",
            async (category) => {
                const repository = await RepositoryFactory.create(
                    DBMode.POSTGRES,
                    category,
                );
                expect(repository).toBeInstanceOf(PostgresOrderRepository);
                expect(Array.isArray(await repository.getAll())).toBe(true);
            },
        );

        it("refuses an unknown category", async () => {
            await expect(
                RepositoryFactory.create(
                    DBMode.POSTGRES,
                    "plant" as ItemCategory,
                ),
            ).rejects.toThrow('No Postgres repository for category "plant"');
        });
    });
});
