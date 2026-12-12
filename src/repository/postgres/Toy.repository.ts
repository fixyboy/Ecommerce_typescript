import { DatabaseError, PoolClient } from "pg";

import { PostgresToy, PostgresToyMapper } from "../../mappers/Toy.mapper";
import { IdentifiableToy } from "../../model/toy.model";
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

const tableName = ItemCategory.TOY;

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS ${tableName} (
    id TEXT PRIMARY KEY,
    toy_type TEXT NOT NULL,
    age_group TEXT NOT NULL,
    brand TEXT NOT NULL,
    material TEXT NOT NULL,
    battery_required TEXT NOT NULL,
    educational TEXT NOT NULL
)`;

const INSERT_TOY = `INSERT INTO ${tableName} (id, toy_type, age_group, brand, material, battery_required, educational)
    VALUES ($1, $2, $3, $4, $5, $6, $7)`;

const SELECT_TOY_BY_ID = `SELECT * FROM ${tableName} WHERE id = $1`;

const SELECT_ALL_TOYS = `SELECT * FROM ${tableName}`;

// id stays $1 so INSERT and UPDATE can share the same parameter array (toParams).
const UPDATE_TOY = `UPDATE ${tableName} SET toy_type = $2, age_group = $3, brand = $4, material = $5, battery_required = $6, educational = $7
    WHERE id = $1`;

const DELETE_TOY_BY_ID = `DELETE FROM ${tableName} WHERE id = $1`;

// Postgres error codes that mean "the item is bad", not "the database is broken".
const UNIQUE_VIOLATION = "23505";
const NOT_NULL_VIOLATION = "23502";

export class ToyRepository implements ITransactionalRepository<IdentifiableToy> {
    private readonly mapper = new PostgresToyMapper();

    async init(): Promise<void> {
        try {
            const pool = await ConnectionManager.getConnection();
            await pool.query(CREATE_TABLE);
            logger.info("Toy table initialized.");
        } catch (error) {
            logger.error("Error initializing the toy table: %o", error);
            throw new InitializationException(
                "Failed to initialize the toy table",
                error as Error,
            );
        }
    }

    // `client` is optional: OrderRepository passes its transaction client so this
    // INSERT joins the same transaction. Called alone, it just uses the pool.
    async create(item: IdentifiableToy, client?: PoolClient): Promise<id> {
        try {
            const db = client ?? (await ConnectionManager.getConnection());
            await db.query(INSERT_TOY, this.toParams(item));
            return item.getId();
        } catch (error) {
            throw this.toRepositoryError(
                error,
                `Failed to create toy ${item.getId()}`,
            );
        }
    }

    async get(id: id): Promise<IdentifiableToy> {
        try {
            const pool = await ConnectionManager.getConnection();
            const result = await pool.query<PostgresToy>(SELECT_TOY_BY_ID, [
                id,
            ]);
            if (result.rows.length === 0) {
                throw new ItemNotFoundException(`Toy with id ${id} not found`);
            }
            return this.mapper.map(result.rows[0]);
        } catch (error) {
            throw this.toRepositoryError(error, `Failed to get toy ${id}`);
        }
    }

    async getAll(): Promise<IdentifiableToy[]> {
        try {
            const pool = await ConnectionManager.getConnection();
            const result = await pool.query<PostgresToy>(SELECT_ALL_TOYS);
            return result.rows.map((row) => this.mapper.map(row));
        } catch (error) {
            throw this.toRepositoryError(error, "Failed to get all toys");
        }
    }

    async update(item: IdentifiableToy, client?: PoolClient): Promise<void> {
        try {
            const db = client ?? (await ConnectionManager.getConnection());
            const result = await db.query(UPDATE_TOY, this.toParams(item));
            if (result.rowCount === 0) {
                throw new ItemNotFoundException(
                    `Toy with id ${item.getId()} not found`,
                );
            }
        } catch (error) {
            throw this.toRepositoryError(
                error,
                `Failed to update toy ${item.getId()}`,
            );
        }
    }

    async delete(id: id, client?: PoolClient): Promise<void> {
        try {
            const db = client ?? (await ConnectionManager.getConnection());
            const result = await db.query(DELETE_TOY_BY_ID, [id]);
            if (result.rowCount === 0) {
                throw new ItemNotFoundException(`Toy with id ${id} not found`);
            }
        } catch (error) {
            throw this.toRepositoryError(error, `Failed to delete toy ${id}`);
        }
    }

    // Same order as the $1..$7 placeholders of INSERT_TOY and UPDATE_TOY.
    private toParams(item: IdentifiableToy): string[] {
        return [
            item.getId(),
            item.getToyType(),
            item.getAgeGroup(),
            item.getBrand(),
            item.getMaterial(),
            item.getBatteryRequired(),
            item.getEducational(),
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
