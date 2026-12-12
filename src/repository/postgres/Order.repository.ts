import { DatabaseError } from "pg";

import { SQLiteOrder, SQLiteOrderMapper } from "../../mappers/Order.mapper";
import { IIdentifiableItem } from "../../model/iItem";
import { IIdentifiableOrderItem } from "../../model/iOrder";
import {
    DbException,
    InitializationException,
    InvalidItemException,
    ItemNotFoundException,
} from "../../util/exceptions/repositoryException";
import logger from "../../util/logger";
import { id, InitializableRepository } from "../iRepository";
import { ConnectionManager } from "./ConnectionManager";
import { ITransactionalRepository } from "./ITransactionalRepository";

// "order" is a reserved word in SQL (ORDER BY), hence the double quotes.
// item_id can point to the cake, book or toy table, so there is no foreign key:
// the transactions below keep the two tables consistent instead.
const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS "order" (
    id TEXT PRIMARY KEY,
    quantity INTEGER NOT NULL,
    price DOUBLE PRECISION NOT NULL,
    item_category TEXT NOT NULL,
    item_id TEXT NOT NULL
)`;

const INSERT_ORDER = `INSERT INTO "order" (id, quantity, price, item_category, item_id)
    VALUES ($1, $2, $3, $4, $5)`;

const SELECT_ORDER_BY_ID = `SELECT * FROM "order" WHERE id = $1`;

const SELECT_ALL_ORDERS = `SELECT * FROM "order"`;

const UPDATE_ORDER = `UPDATE "order" SET quantity = $2, price = $3 WHERE id = $1`;

// RETURNING hands back the deleted row, so we learn which item to delete next.
const DELETE_ORDER_BY_ID = `DELETE FROM "order" WHERE id = $1 RETURNING item_id`;

const UNIQUE_VIOLATION = "23505";
const NOT_NULL_VIOLATION = "23502";

export class OrderRepository implements InitializableRepository<IIdentifiableOrderItem> {
    private readonly mapper = new SQLiteOrderMapper();

    constructor(
        private readonly itemRepository: ITransactionalRepository<IIdentifiableItem>,
    ) {}

    async init(): Promise<void> {
        try {
            await this.itemRepository.init();
            const pool = await ConnectionManager.getConnection();
            await pool.query(CREATE_TABLE);
            logger.info("Order table initialized.");
        } catch (error) {
            logger.error("Error initializing the order table: %o", error);
            throw new InitializationException(
                "Failed to initialize the order table",
                error as Error,
            );
        }
    }

    // An order = 2 rows (the item + the order). Both are saved, or neither.
    async create(order: IIdentifiableOrderItem): Promise<id> {
        const pool = await ConnectionManager.getConnection();
        const client = await pool.connect(); // 1. keep ONE connection for this order
        try {
            await client.query("BEGIN"); // 2. the transaction starts on that connection
            await this.itemRepository.create(order.getItem(), client); // 3. the item joins it
            await client.query(INSERT_ORDER, [
                // 4. the order row, same connection
                order.getId(),
                order.getQuantity(),
                order.getPrice(),
                order.getItem().getCategory(),
                order.getItem().getId(),
            ]);
            await client.query("COMMIT"); // 5a. success: both rows are saved together
            return order.getId();
        } catch (error) {
            await client.query("ROLLBACK"); // 5b. any failure: neither row is saved
            throw this.toRepositoryError(
                error,
                `Failed to create order ${order.getId()}`,
            );
        } finally {
            client.release(); // 6. always hand the connection back, success or failure
        }
    }

    async get(id: id): Promise<IIdentifiableOrderItem> {
        try {
            const pool = await ConnectionManager.getConnection();
            const result = await pool.query<SQLiteOrder>(SELECT_ORDER_BY_ID, [
                id,
            ]);
            if (result.rows.length === 0) {
                throw new ItemNotFoundException(
                    `Order with id ${id} not found`,
                );
            }
            const row = result.rows[0];
            const item = await this.itemRepository.get(row.item_id);
            return this.mapper.map({ data: row, item });
        } catch (error) {
            throw this.toRepositoryError(error, `Failed to get order ${id}`);
        }
    }

    // The "order" table holds the orders of every category. This repository
    // returns only those whose item lives in its own item table.
    async getAll(): Promise<IIdentifiableOrderItem[]> {
        try {
            const pool = await ConnectionManager.getConnection();
            const items = await this.itemRepository.getAll();
            const itemsById = new Map(
                items.map((item) => [item.getId(), item]),
            );
            const result = await pool.query<SQLiteOrder>(SELECT_ALL_ORDERS);

            const orders: IIdentifiableOrderItem[] = [];
            for (const row of result.rows) {
                const item = itemsById.get(row.item_id);
                if (item) {
                    orders.push(this.mapper.map({ data: row, item }));
                }
            }
            return orders;
        } catch (error) {
            throw this.toRepositoryError(error, "Failed to get all orders");
        }
    }

    // Same 6 steps as create: the order row and its item change together.
    async update(order: IIdentifiableOrderItem): Promise<void> {
        const pool = await ConnectionManager.getConnection();
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const result = await client.query(UPDATE_ORDER, [
                order.getId(),
                order.getQuantity(),
                order.getPrice(),
            ]);
            if (result.rowCount === 0) {
                throw new ItemNotFoundException(
                    `Order with id ${order.getId()} not found`,
                );
            }
            await this.itemRepository.update(order.getItem(), client);
            await client.query("COMMIT");
        } catch (error) {
            await client.query("ROLLBACK");
            throw this.toRepositoryError(
                error,
                `Failed to update order ${order.getId()}`,
            );
        } finally {
            client.release();
        }
    }

    // Same 6 steps: delete the order, then its item (found through RETURNING).
    async delete(id: id): Promise<void> {
        const pool = await ConnectionManager.getConnection();
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const result = await client.query<Pick<SQLiteOrder, "item_id">>(
                DELETE_ORDER_BY_ID,
                [id],
            );
            if (result.rows.length === 0) {
                throw new ItemNotFoundException(
                    `Order with id ${id} not found`,
                );
            }
            await this.itemRepository.delete(result.rows[0].item_id, client);
            await client.query("COMMIT");
        } catch (error) {
            await client.query("ROLLBACK");
            throw this.toRepositoryError(error, `Failed to delete order ${id}`);
        } finally {
            client.release();
        }
    }

    // Same idea as in CakeRepository. The item repository may already have
    // turned its error into one of ours: those pass through untouched too.
    private toRepositoryError(error: unknown, message: string): Error {
        if (
            error instanceof ItemNotFoundException ||
            error instanceof InvalidItemException ||
            error instanceof DbException
        ) {
            return error;
        }
        logger.error("%s: %o", message, error);
        if (
            error instanceof DatabaseError &&
            (error.code === UNIQUE_VIOLATION ||
                error.code === NOT_NULL_VIOLATION)
        ) {
            return new InvalidItemException(`${message}: ${error.message}`);
        }
        return new DbException(message, error as Error);
    }
}
