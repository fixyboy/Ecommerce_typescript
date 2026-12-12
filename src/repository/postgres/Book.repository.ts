import { DatabaseError, PoolClient } from "pg";

import { PostgresBook, PostgresBookMapper } from "../../mappers/Book.mapper";
import { IdentifiableBook } from "../../model/book.model";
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

const tableName = ItemCategory.BOOK;

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS ${tableName} (
    id TEXT PRIMARY KEY,
    book_title TEXT NOT NULL,
    author TEXT NOT NULL,
    genre TEXT NOT NULL,
    format TEXT NOT NULL,
    language TEXT NOT NULL,
    publisher TEXT NOT NULL,
    special_edition TEXT NOT NULL,
    packaging TEXT NOT NULL
)`;

const INSERT_BOOK = `INSERT INTO ${tableName} (id, book_title, author, genre, format, language, publisher, special_edition, packaging)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`;

const SELECT_BOOK_BY_ID = `SELECT * FROM ${tableName} WHERE id = $1`;

const SELECT_ALL_BOOKS = `SELECT * FROM ${tableName}`;

// id stays $1 so INSERT and UPDATE can share the same parameter array (toParams).
const UPDATE_BOOK = `UPDATE ${tableName} SET book_title = $2, author = $3, genre = $4, format = $5, language = $6, publisher = $7, special_edition = $8, packaging = $9
    WHERE id = $1`;

const DELETE_BOOK_BY_ID = `DELETE FROM ${tableName} WHERE id = $1`;

// Postgres error codes that mean "the item is bad", not "the database is broken".
const UNIQUE_VIOLATION = "23505";
const NOT_NULL_VIOLATION = "23502";

export class BookRepository implements ITransactionalRepository<IdentifiableBook> {
    private readonly mapper = new PostgresBookMapper();

    async init(): Promise<void> {
        try {
            const pool = await ConnectionManager.getConnection();
            await pool.query(CREATE_TABLE);
            logger.info("Book table initialized.");
        } catch (error) {
            logger.error("Error initializing the book table: %o", error);
            throw new InitializationException(
                "Failed to initialize the book table",
                error as Error,
            );
        }
    }

    // `client` is optional: OrderRepository passes its transaction client so this
    // INSERT joins the same transaction. Called alone, it just uses the pool.
    async create(item: IdentifiableBook, client?: PoolClient): Promise<id> {
        try {
            const db = client ?? (await ConnectionManager.getConnection());
            await db.query(INSERT_BOOK, this.toParams(item));
            return item.getId();
        } catch (error) {
            throw this.toRepositoryError(
                error,
                `Failed to create book ${item.getId()}`,
            );
        }
    }

    async get(id: id): Promise<IdentifiableBook> {
        try {
            const pool = await ConnectionManager.getConnection();
            const result = await pool.query<PostgresBook>(SELECT_BOOK_BY_ID, [
                id,
            ]);
            if (result.rows.length === 0) {
                throw new ItemNotFoundException(`Book with id ${id} not found`);
            }
            return this.mapper.map(result.rows[0]);
        } catch (error) {
            throw this.toRepositoryError(error, `Failed to get book ${id}`);
        }
    }

    async getAll(): Promise<IdentifiableBook[]> {
        try {
            const pool = await ConnectionManager.getConnection();
            const result = await pool.query<PostgresBook>(SELECT_ALL_BOOKS);
            return result.rows.map((row) => this.mapper.map(row));
        } catch (error) {
            throw this.toRepositoryError(error, "Failed to get all books");
        }
    }

    async update(item: IdentifiableBook, client?: PoolClient): Promise<void> {
        try {
            const db = client ?? (await ConnectionManager.getConnection());
            const result = await db.query(UPDATE_BOOK, this.toParams(item));
            if (result.rowCount === 0) {
                throw new ItemNotFoundException(
                    `Book with id ${item.getId()} not found`,
                );
            }
        } catch (error) {
            throw this.toRepositoryError(
                error,
                `Failed to update book ${item.getId()}`,
            );
        }
    }

    async delete(id: id, client?: PoolClient): Promise<void> {
        try {
            const db = client ?? (await ConnectionManager.getConnection());
            const result = await db.query(DELETE_BOOK_BY_ID, [id]);
            if (result.rowCount === 0) {
                throw new ItemNotFoundException(`Book with id ${id} not found`);
            }
        } catch (error) {
            throw this.toRepositoryError(error, `Failed to delete book ${id}`);
        }
    }

    // Same order as the $1..$9 placeholders of INSERT_BOOK and UPDATE_BOOK.
    private toParams(item: IdentifiableBook): string[] {
        return [
            item.getId(),
            item.getBookTitle(),
            item.getAuthor(),
            item.getGenre(),
            item.getFormat(),
            item.getLanguage(),
            item.getPublisher(),
            item.getSpecialEdition(),
            item.getPackaging(),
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
