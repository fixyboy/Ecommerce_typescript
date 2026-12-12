import { PoolClient } from "pg";

import { ID, id, InitializableRepository } from "../iRepository";

// A repository whose writes can join a transaction someone else started:
// the caller passes the connection it borrowed (client), and the write runs on it.
export interface ITransactionalRepository<
    T extends ID,
> extends InitializableRepository<T> {
    create(item: T, client?: PoolClient): Promise<id>;
    update(item: T, client?: PoolClient): Promise<void>;
    delete(id: id, client?: PoolClient): Promise<void>;
}
