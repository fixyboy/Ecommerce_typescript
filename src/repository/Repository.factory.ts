import { IIdentifiableItem, ItemCategory } from "../model/iItem";
import { IIdentifiableOrderItem } from "../model/iOrder";
import { InitializableRepository, IRepository } from "./iRepository";
import { BookRepository } from "./postgres/Book.repository";
import { CakeRepository as PostgresCakeRepository } from "./postgres/Cake.repository";
import { ITransactionalRepository } from "./postgres/ITransactionalRepository";
import { OrderRepository as PostgresOrderRepository } from "./postgres/Order.repository";
import { ToyRepository } from "./postgres/Toy.repository";
import { CakeRepository as SQLiteCakeRepository } from "./sqlite/Cake.order.repository";
import { OrderRepository as SQLiteOrderRepository } from "./sqlite/Order.repository";

export enum DBMode {
    SQLITE = "sqlite",
    POSTGRES = "postgres",
}

// One place that knows how to assemble an order repository. Callers say WHAT
// they want (storage + category) and never HOW it is built.
export class RepositoryFactory {
    // Returns a ready-to-use repository: its tables already exist.
    static async create(
        mode: DBMode,
        category: ItemCategory,
    ): Promise<IRepository<IIdentifiableOrderItem>> {
        const repository = this.build(mode, category);
        await repository.init();
        return repository;
    }

    private static build(
        mode: DBMode,
        category: ItemCategory,
    ): InitializableRepository<IIdentifiableOrderItem> {
        switch (mode) {
            case DBMode.POSTGRES:
                return new PostgresOrderRepository(
                    this.postgresItemRepository(category),
                );
            case DBMode.SQLITE:
                if (category !== ItemCategory.CAKE) {
                    throw new Error(
                        `SQLite has no "${category}" repository yet`,
                    );
                }
                return new SQLiteOrderRepository(new SQLiteCakeRepository());
            default:
                throw new Error(`Unknown storage mode "${mode}"`);
        }
    }

    private static postgresItemRepository(
        category: ItemCategory,
    ): ITransactionalRepository<IIdentifiableItem> {
        switch (category) {
            case ItemCategory.CAKE:
                return new PostgresCakeRepository();
            case ItemCategory.BOOK:
                return new BookRepository();
            case ItemCategory.TOY:
                return new ToyRepository();
            default:
                throw new Error(
                    `No Postgres repository for category "${category}"`,
                );
        }
    }
}
