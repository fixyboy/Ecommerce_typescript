
import { IIdentifiableOrderItem } from "../../model/iOrder";
import { id, Initializable, IRepository } from "../iRepository";
import logger from "../../util/logger";
import { InitializationException } from "../../util/exceptions/repositoryException";
import { ConnectionManager } from "./ConnectionManager";
import { DbException } from "../../util/exceptions/repositoryException";
import { IIdentifiableItem } from "../../model/iItem";
import { SQLiteOrder, SQLiteOrderMapper } from "../../mappers/Order.mapper";
const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS "order" (
            id TEXT PRIMARY KEY,
            quantity INTEGER NOT NULL,
            price REAL NOT NULL,
            item_category TEXT NOT NULL,
            item_id TEXT NOT NULL
        )`;
const INSERT_ORDER = `INSERT INTO "order" (id, quantity, price, item_category, item_id) VALUES (?, ?, ?, ?, ?)`;
const SELECT_ORDER_BY_ID = `SELECT * FROM "order" WHERE id = ?`;
const SELECT_ALL_ORDERS = `SELECT * FROM "order" WHERE item_category = ?`;
const DELETE_ORDER_BY_ID = `DELETE FROM "order" WHERE id = ?`;
const UPDATE_ORDER_BY_ID = `UPDATE "order" SET quantity = ?, price = ? WHERE id = ?`;

export class OrderRepository implements IRepository<IIdentifiableOrderItem>, Initializable {
    constructor(private readonly itemRepository: IRepository<IIdentifiableItem> & Initializable) {
    }

    async init() {
        try {
            const conn = await ConnectionManager.getConnection();
            await conn.exec(CREATE_TABLE);
            await this.itemRepository.init();
            logger.info("Order table initialized successfully.");
        } catch (error: Error | unknown) {
            logger.error("Error initializing Order table:", error);
            throw new InitializationException("Failed to initialize Order table.", error as Error);
        }
    }

    async create(order: IIdentifiableOrderItem): Promise<id> {
        let conn;
        try {
            conn = await ConnectionManager.getConnection();
            await conn.exec("BEGIN TRANSACTION");
            const item_id = await this.itemRepository.create(order.getItem());
            await conn.run(INSERT_ORDER,
                [order.getId(),
                order.getQuantity(),
                order.getPrice(),
                order.getItem().getCategory(),
                    item_id]);
            await conn.exec("COMMIT TRANSACTION");
            return order.getId();
        }
        catch (error: Error | unknown) {
            logger.error("Error creating order:", error);
            if (conn) {
                await conn.exec("ROLLBACK TRANSACTION");
            }
            throw new DbException("Failed to create order.", error as Error);
        }
        // transaction
        // insert data into order table
        // insert data into 'item' table based on the item category
        // commit transaction
    }
    async get(id: id): Promise<IIdentifiableOrderItem> {

        try {
            const conn = await ConnectionManager.getConnection();
            const result = await conn.get<SQLiteOrder>(SELECT_ORDER_BY_ID, [id]);
            if (!result) {
                logger.error("Order with ID %s not found.", id);
                throw new Error(`Order with ID ${id} not found.`);
            }
            const item = await this.itemRepository.get(result.item_id);

            return new SQLiteOrderMapper().map({ data: result, item: item });
        }
        catch (error: Error | unknown) {
            logger.error("Error retrieving order: %s %o", id, error);
            throw new DbException("Failed to retrieve order of id" + id, error as Error);
        }
    }
    async getAll(): Promise<IIdentifiableOrderItem[]> {
        try {
            const conn = await ConnectionManager.getConnection();
            const items = await this.itemRepository.getAll();
            if (items.length === 0) {
                logger.info("No items found in the repository.");
                return [];
            }
            const orders = await conn.all<SQLiteOrder[]>(SELECT_ALL_ORDERS, [items[0].getCategory()]);

            //for each binded order or item map into an identifiable order
            const bindedOrders = orders.map((order) => {
                const item = items.find(i => i.getId() === order.item_id);
                // return list of identifiable orders
                if (!item) {
                    throw new Error(`Item with ID ${order.item_id} not found for order ${order.id}`);
                }
                return { order, item };
            });
            const mapper = new SQLiteOrderMapper();
            const identifiableOrders = bindedOrders.map(({ order, item }) => mapper.map({ data: order, item: item }));
            return identifiableOrders;
        }
        catch (error: Error | unknown) {
            logger.error("Error retrieving all orders: %o", error);
            throw new DbException("Failed to retrieve all orders.", error as Error);
        }
    }
    async update(order: IIdentifiableOrderItem): Promise<void> {
        let conn;
        try {
            conn = await ConnectionManager.getConnection();
            await conn.exec("BEGIN TRANSACTION");
            await this.itemRepository.update(order.getItem());
            await conn.run(UPDATE_ORDER_BY_ID, [
                order.getQuantity(),
                order.getPrice(),
                order.getId()
            ]);
            await conn.exec("COMMIT TRANSACTION");
        }
        catch (error: Error | unknown) {
            logger.error("Error creating order:", error);
            if (conn) {
                await conn.exec("ROLLBACK TRANSACTION");
            }
            throw new DbException("Failed to update order of id " + order.getId(), error as Error);
        }
    }
    async delete(id: id): Promise<void> {
        let conn;
        try {
            conn = await ConnectionManager.getConnection();
            await conn.exec("BEGIN TRANSACTION");
            await this.itemRepository.delete(id);
            await conn.run(DELETE_ORDER_BY_ID, [id]);
            await conn.exec("COMMIT TRANSACTION");
        }
        catch (error: Error | unknown) {
            logger.error("Error creating order:", error);
            if (conn) {
                await conn.exec("ROLLBACK TRANSACTION");
            }
            throw new DbException("Failed to delete order.", error as Error);
        }
    }

}