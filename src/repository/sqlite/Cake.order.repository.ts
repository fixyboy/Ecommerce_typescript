import { IIdentifiableCake } from "../../model/cake.model";
import { id, Initializable, IRepository } from "../iRepository";
import logger from "../../util/logger";
import { DbException, InitializationException, ItemNotFoundException } from "../../util/exceptions/repositoryException";
import { ConnectionManager } from "./ConnectionManager";
import { ItemCategory } from "../../model/iItem";
import { SQLiteCake, SQLiteCakeMapper } from "../../mappers/Cake.mapper";


const tableName = ItemCategory.CAKE;
const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS ${tableName} (
            id TEXT PRIMARY KEY,
            type TEXT NOT NULL,
            flavor TEXT NOT NULL,
            filling TEXT NOT NULL,
            size INTEGER NOT NULL,
            layers INTEGER NOT NULL,
            frosting_type TEXT NOT NULL,
            frosting_flavor TEXT NOT NULL,
            decoration_type TEXT NOT NULL,
            decoration_color TEXT NOT NULL,
            custom_message TEXT NOT NULL,
            shape TEXT NOT NULL,
            allergies TEXT NOT NULL,
            special_ingredients TEXT NOT NULL,
            packaging_type TEXT NOT NULL
        )`;

const INSERT_CAKE = `INSERT INTO ${tableName} (id, type, flavor, filling, size, layers, frosting_type, frosting_flavor, decoration_type, decoration_color, custom_message, shape, allergies, special_ingredients, packaging_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const SELECT_ORDER_BY_ID = `SELECT * FROM ${tableName} WHERE id = ?`;

const SELECT_ALL_ORDERS = `SELECT * FROM ${tableName}`;

const DELETE_ORDER_BY_ID = `DELETE FROM ${tableName} WHERE id = ?`;

const UPDATE_ORDER_BY_ID = `UPDATE ${tableName} SET type = ?, flavor = ?, filling = ?, size = ?, layers = ?, frosting_type = ?, frosting_flavor = ?, decoration_type = ?, decoration_color = ?, custom_message = ?, shape = ?, allergies = ?, special_ingredients = ?, packaging_type = ? WHERE id = ?`;

export class CakeRepository implements IRepository<IIdentifiableCake>, Initializable {

    constructor() {

    }
    async init(): Promise<void> {
        try {
            const con = await ConnectionManager.getConnection();
            await con.exec(CREATE_TABLE);
            logger.info("Order table initialized successfully.");
        } catch (error: Error | unknown) {
            logger.error("Error initializing Cake table:", error);
            throw new InitializationException("Failed to initialize Order table.", error as Error);
        }
    };

    async create(item: IIdentifiableCake): Promise<id> {
        // it is expected that a transaction is already started before calling this method
        try {
            const conn = await ConnectionManager.getConnection();
            await conn.run(INSERT_CAKE,
                [item.getId(),
                item.getType(),
                item.getFlavor(),
                item.getFilling(),
                item.getSize(),
                item.getLayers(),
                item.getFrostingType(),
                item.getFrostingFlavor(),
                item.getDecorationType(),
                item.getDecorationColor(),
                item.getCustomMessage(),
                item.getShape(),
                item.getAllergies(),
                item.getSpecialIngredients(),
                item.getPackagingType()
                ]);
            return item.getId();
        }
        catch (error: Error | unknown) {
            logger.error("Error creating cake:", error);
            throw new DbException("Failed to create cake.", error as Error);
        }
    }
    async get(id: id): Promise<IIdentifiableCake> {
        try {
            const conn = await ConnectionManager.getConnection();
            const result = await conn.get<SQLiteCake>(SELECT_ORDER_BY_ID, [id]);
            logger.info("Cake with ID %s retrieved successfully.%o", id, result);
            if (!result) {
                throw new ItemNotFoundException(`Cake with ID ${id} not found.`);
            }
            return new SQLiteCakeMapper().map(result);
        }
        catch (error: Error | unknown) {
            logger.error("Error retrieving cake: %s %o", id, error);
            throw new DbException("Failed to retrieve cake of id" + id, error as Error);
        }
    }
    async getAll(): Promise<IIdentifiableCake[]> {
         try {
            const conn = await ConnectionManager.getConnection();
            const result = await conn.all<SQLiteCake[]>(SELECT_ALL_ORDERS);
            if (!result) {
                return [];
            }
            //logger.info("All cakes retrieved successfully.%o", result);
           const mapper = new SQLiteCakeMapper();
           return result.map(cake => mapper.map(cake));
        }
        catch (error: Error | unknown) {
            logger.error("Failed to get all cakes: %o", error);
            throw new DbException("Failed to retrieve cakes.", error as Error);
        }
    }
    async update(item: IIdentifiableCake): Promise<void> {
        try {
            const conn = await ConnectionManager.getConnection();
            await conn.run(UPDATE_ORDER_BY_ID,
                [item.getType(),
                item.getFlavor(),
                item.getFilling(),
                item.getSize(),
                item.getLayers(),
                item.getFrostingType(),
                item.getFrostingFlavor(),
                item.getDecorationType(),
                item.getDecorationColor(),
                item.getCustomMessage(),
                item.getShape(),
                item.getAllergies(),
                item.getSpecialIngredients(),
                item.getPackagingType(),
                item.getId()
                ]);
            logger.info("Cake with ID %s updated successfully.%o", item.getId(), {});
        }
        catch (error: Error | unknown) {
            logger.error("Error updating cake: %s %o", item.getId(), error);
            throw new DbException("Failed to update cake.", error as Error);
        }
    }
    async delete(id: id): Promise<void> {
        try {
            const conn = await ConnectionManager.getConnection();
            await conn.run(DELETE_ORDER_BY_ID, [id]);
            logger.info("Cake with ID %s deleted successfully.%o", id, {});
        } catch (error: Error | unknown) {
            logger.error("Error deleting cake: %s %o", id, error);
            throw new DbException("Failed to delete cake.", error as Error);
        }
    }

}