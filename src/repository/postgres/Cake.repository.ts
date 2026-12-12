import { DatabaseError, PoolClient } from "pg";

import { SQLiteCake, SQLiteCakeMapper } from "../../mappers/Cake.mapper";
import { IIdentifiableCake } from "../../model/cake.model";
import { ItemCategory } from "../../model/iItem";
import {
    DbException,
    InitializationException,
    InvalidItemException,
    ItemNotFoundException,
} from "../../util/exceptions/repositoryException";
import logger from "../../util/logger";
import { id } from "../iRepository";
import { ConnectionManager } from "./ConnectionManager";
import { ITransactionalRepository } from "./ITransactionalRepository";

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

const INSERT_CAKE = `INSERT INTO ${tableName} (id, type, flavor, filling, size, layers, frosting_type, frosting_flavor, decoration_type, decoration_color, custom_message, shape, allergies, special_ingredients, packaging_type)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`;

const SELECT_CAKE_BY_ID = `SELECT * FROM ${tableName} WHERE id = $1`;

const SELECT_ALL_CAKES = `SELECT * FROM ${tableName}`;

// id stays $1 so INSERT and UPDATE can share the same parameter array (toParams).
const UPDATE_CAKE = `UPDATE ${tableName} SET type = $2, flavor = $3, filling = $4, size = $5, layers = $6, frosting_type = $7, frosting_flavor = $8, decoration_type = $9, decoration_color = $10, custom_message = $11, shape = $12, allergies = $13, special_ingredients = $14, packaging_type = $15
    WHERE id = $1`;

const DELETE_CAKE_BY_ID = `DELETE FROM ${tableName} WHERE id = $1`;

// Postgres error codes that mean "the item is bad", not "the database is broken".
const UNIQUE_VIOLATION = "23505";
const NOT_NULL_VIOLATION = "23502";

export class CakeRepository implements ITransactionalRepository<IIdentifiableCake> {
    private readonly mapper = new SQLiteCakeMapper();

    async init(): Promise<void> {
        try {
            const pool = await ConnectionManager.getConnection();
            await pool.query(CREATE_TABLE);
            logger.info("Cake table initialized.");
        } catch (error) {
            logger.error("Error initializing the cake table: %o", error);
            throw new InitializationException(
                "Failed to initialize the cake table",
                error as Error,
            );
        }
    }

    // `client` is optional: OrderRepository passes its transaction client so this
    // INSERT joins the same transaction. Called alone, it just uses the pool.
    async create(item: IIdentifiableCake, client?: PoolClient): Promise<id> {
        try {
            const db = client ?? (await ConnectionManager.getConnection());
            await db.query(INSERT_CAKE, this.toParams(item));
            return item.getId();
        } catch (error) {
            throw this.toRepositoryError(
                error,
                `Failed to create cake ${item.getId()}`,
            );
        }
    }

    async get(id: id): Promise<IIdentifiableCake> {
        try {
            const pool = await ConnectionManager.getConnection();
            const result = await pool.query<SQLiteCake>(SELECT_CAKE_BY_ID, [
                id,
            ]);
            if (result.rows.length === 0) {
                throw new ItemNotFoundException(`Cake with id ${id} not found`);
            }
            return this.mapper.map(result.rows[0]);
        } catch (error) {
            throw this.toRepositoryError(error, `Failed to get cake ${id}`);
        }
    }

    async getAll(): Promise<IIdentifiableCake[]> {
        try {
            const pool = await ConnectionManager.getConnection();
            const result = await pool.query<SQLiteCake>(SELECT_ALL_CAKES);
            return result.rows.map((row) => this.mapper.map(row));
        } catch (error) {
            throw this.toRepositoryError(error, "Failed to get all cakes");
        }
    }

    async update(item: IIdentifiableCake, client?: PoolClient): Promise<void> {
        try {
            const db = client ?? (await ConnectionManager.getConnection());
            const result = await db.query(UPDATE_CAKE, this.toParams(item));
            if (result.rowCount === 0) {
                throw new ItemNotFoundException(
                    `Cake with id ${item.getId()} not found`,
                );
            }
        } catch (error) {
            throw this.toRepositoryError(
                error,
                `Failed to update cake ${item.getId()}`,
            );
        }
    }

    async delete(id: id, client?: PoolClient): Promise<void> {
        try {
            const db = client ?? (await ConnectionManager.getConnection());
            const result = await db.query(DELETE_CAKE_BY_ID, [id]);
            if (result.rowCount === 0) {
                throw new ItemNotFoundException(`Cake with id ${id} not found`);
            }
        } catch (error) {
            throw this.toRepositoryError(error, `Failed to delete cake ${id}`);
        }
    }

    // Same order as the $1..$15 placeholders of INSERT_CAKE and UPDATE_CAKE.
    private toParams(item: IIdentifiableCake): (string | number)[] {
        return [
            item.getId(),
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
            item.getPackagingType(),
        ];
    }

    // Our own exceptions pass through untouched, so callers can still tell
    // "not found" from "database down". Postgres errors become ours.
    private toRepositoryError(error: unknown, message: string): Error {
        if (error instanceof ItemNotFoundException) {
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
