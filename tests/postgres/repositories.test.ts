import {
    BookBuilder,
    IdentifiableBookBuilder,
} from "../../src/builders/book.builder";
import {
    CakeBuilder,
    IdentifiableCakeBuilder,
} from "../../src/builders/cake.builder";
import {
    IdentifiableOrderItemBuilder,
    OrderBuilder,
} from "../../src/builders/order.builder";
import {
    IdentifiableToyBuilder,
    ToyBuilder,
} from "../../src/builders/toy.builder";
import config from "../../src/config";
import { IdentifiableBook } from "../../src/model/book.model";
import { IIdentifiableCake } from "../../src/model/cake.model";
import { IIdentifiableItem } from "../../src/model/iItem";
import { IIdentifiableOrderItem } from "../../src/model/iOrder";
import { IdentifiableToy } from "../../src/model/toy.model";
import { BookRepository } from "../../src/repository/postgres/Book.repository";
import { CakeRepository } from "../../src/repository/postgres/Cake.repository";
import { ConnectionManager } from "../../src/repository/postgres/ConnectionManager";
import { ITransactionalRepository } from "../../src/repository/postgres/ITransactionalRepository";
import { OrderRepository } from "../../src/repository/postgres/Order.repository";
import { ToyRepository } from "../../src/repository/postgres/Toy.repository";
import {
    InvalidItemException,
    ItemNotFoundException,
} from "../../src/util/exceptions/repositoryException";
import logger from "../../src/util/logger";

// These tests run against the real Neon database (they are integration tests).
// Without DATABASE_URL they are skipped instead of failing.
const describeIfDb = config.storage.postgres ? describe : describe.skip;

jest.setTimeout(30_000); // a sleeping Neon database can take a few seconds to wake up

// ---------- test data ----------

function makeCake(id: string, flavor = "Vanilla"): IIdentifiableCake {
    const cake = CakeBuilder.newBuilder()
        .setType("Sponge")
        .setFlavor(flavor)
        .setFilling("Cream")
        .setSize(20)
        .setLayers(2)
        .setFrostingType("Buttercream")
        .setFrostingFlavor("Vanilla")
        .setDecorationType("Sprinkles")
        .setDecorationColor("Blue")
        .setCustomMessage("Happy Birthday")
        .setShape("Round")
        .setAllergies("Nuts")
        .setSpecialIngredients("None")
        .setPackagingType("Box")
        .build();
    return IdentifiableCakeBuilder.newBuilder().setId(id).setCake(cake).build();
}

function makeBook(id: string, title = "Dune"): IdentifiableBook {
    const book = BookBuilder.newBuilder()
        .setBookTitle(title)
        .setAuthor("Frank Herbert")
        .setGenre("Science Fiction")
        .setFormat("Paperback")
        .setLanguage("English")
        .setPublisher("Ace")
        .setSpecialEdition("No")
        .setPackaging("Box")
        .build();
    return IdentifiableBookBuilder.newBuilder().setId(id).setBook(book).build();
}

function makeToy(id: string, brand = "Lego"): IdentifiableToy {
    const toy = ToyBuilder.newBuilder()
        .setToyType("Puzzle")
        .setAgeGroup("8+")
        .setBrand(brand)
        .setMaterial("Plastic")
        .setBatteryRequired("No")
        .setEducational("Yes")
        .build();
    return IdentifiableToyBuilder.newBuilder().setId(id).setToy(toy).build();
}

function makeOrder(
    id: string,
    item: IIdentifiableItem,
    quantity = 1,
    price = 25,
): IIdentifiableOrderItem {
    const order = OrderBuilder.newBuilder()
        .setId(id)
        .setQuantity(quantity)
        .setPrice(price)
        .setItem(item)
        .build();
    return IdentifiableOrderItemBuilder.newBuilder()
        .setOrder(order)
        .setItem(item)
        .build();
}

// Simulates bad data reaching the repository: the builder would refuse a null,
// so we put it straight into a field of an already built item.
function withNull<T extends object>(item: T, field: string): T {
    return Object.assign(item, { [field]: null });
}

// ---------- shared tests: Cake, Book and Toy must all behave the same ----------

function itemRepositoryTests<T extends IIdentifiableItem>(
    name: string,
    newRepository: () => ITransactionalRepository<T>,
    makeItem: (id: string, variant?: string) => T,
    readVariant: (item: T) => string, // the field the update test changes
    requiredField: string, // a NOT NULL column, for the null test
) {
    describe(`${name}Repository`, () => {
        const repository = newRepository();

        it("creates an item and gets it back with the same values", async () => {
            const item = makeItem("item-1");
            expect(await repository.create(item)).toBe("item-1");
            expect(await repository.get("item-1")).toEqual(item);
        });

        it("getAll returns every item", async () => {
            await repository.create(makeItem("item-1"));
            await repository.create(makeItem("item-2"));
            expect(await repository.getAll()).toHaveLength(2);
        });

        it("getAll returns an empty array when the table is empty", async () => {
            expect(await repository.getAll()).toEqual([]);
        });

        it("updates an item", async () => {
            await repository.create(makeItem("item-1"));
            await repository.update(makeItem("item-1", "Changed"));
            expect(readVariant(await repository.get("item-1"))).toBe("Changed");
        });

        it("deletes an item", async () => {
            await repository.create(makeItem("item-1"));
            await repository.delete("item-1");
            await expect(repository.get("item-1")).rejects.toThrow(
                ItemNotFoundException,
            );
        });

        it("throws ItemNotFoundException for a missing id (get, update, delete)", async () => {
            await expect(repository.get("missing")).rejects.toThrow(
                ItemNotFoundException,
            );
            await expect(
                repository.update(makeItem("missing")),
            ).rejects.toThrow(ItemNotFoundException);
            await expect(repository.delete("missing")).rejects.toThrow(
                ItemNotFoundException,
            );
        });

        it("rejects a duplicate id", async () => {
            await repository.create(makeItem("item-1"));
            await expect(repository.create(makeItem("item-1"))).rejects.toThrow(
                InvalidItemException,
            );
        });

        it("rejects a null value in a required column", async () => {
            const broken = withNull(makeItem("item-1"), requiredField);
            await expect(repository.create(broken)).rejects.toThrow(
                InvalidItemException,
            );
            await expect(repository.get("item-1")).rejects.toThrow(
                ItemNotFoundException,
            );
        });
    });
}

// ---------- the suite ----------

describeIfDb("Postgres repositories", () => {
    beforeAll(async () => {
        logger.silent = true; // the expected errors would flood the test output
        // init() of an OrderRepository also creates its item table
        await new OrderRepository(new CakeRepository()).init();
        await new OrderRepository(new BookRepository()).init();
        await new OrderRepository(new ToyRepository()).init();
    });

    beforeEach(async () => {
        // every test starts from empty tables
        const pool = await ConnectionManager.getConnection();
        await pool.query(`TRUNCATE cake, book, toy, "order"`);
    });

    afterAll(async () => {
        await ConnectionManager.closeConnection(); // otherwise Jest never exits
        logger.silent = false;
    });

    itemRepositoryTests(
        "Cake",
        () => new CakeRepository(),
        makeCake,
        (cake) => cake.getFlavor(),
        "flavor",
    );
    itemRepositoryTests(
        "Book",
        () => new BookRepository(),
        makeBook,
        (book) => book.getBookTitle(),
        "author",
    );
    itemRepositoryTests(
        "Toy",
        () => new ToyRepository(),
        makeToy,
        (toy) => toy.getBrand(),
        "brand",
    );

    describe("OrderRepository", () => {
        const cakes = new CakeRepository();
        const orders = new OrderRepository(cakes);

        it("creates an order with its item and gets both back", async () => {
            expect(
                await orders.create(makeOrder("order-1", makeCake("cake-1"))),
            ).toBe("order-1");
            const found = await orders.get("order-1");
            expect(found.getQuantity()).toBe(1);
            expect(found.getPrice()).toBe(25);
            expect(found.getItem()).toEqual(makeCake("cake-1"));
        });

        it("getAll returns only the orders of its own item type", async () => {
            await orders.create(makeOrder("order-cake", makeCake("cake-1")));
            await new OrderRepository(new BookRepository()).create(
                makeOrder("order-book", makeBook("book-1")),
            );
            const all = await orders.getAll();
            expect(all.map((order) => order.getId())).toEqual(["order-cake"]);
        });

        it("updates the order and its item together", async () => {
            await orders.create(makeOrder("order-1", makeCake("cake-1")));
            await orders.update(
                makeOrder("order-1", makeCake("cake-1", "Lemon"), 3, 40),
            );
            const found = await orders.get("order-1");
            expect(found.getQuantity()).toBe(3);
            expect(found.getPrice()).toBe(40);
            expect((found.getItem() as IIdentifiableCake).getFlavor()).toBe(
                "Lemon",
            );
        });

        it("deletes the order and its item together", async () => {
            await orders.create(makeOrder("order-1", makeCake("cake-1")));
            await orders.delete("order-1");
            await expect(orders.get("order-1")).rejects.toThrow(
                ItemNotFoundException,
            );
            await expect(cakes.get("cake-1")).rejects.toThrow(
                ItemNotFoundException,
            );
        });

        it("throws ItemNotFoundException for a missing order (get, delete)", async () => {
            await expect(orders.get("missing")).rejects.toThrow(
                ItemNotFoundException,
            );
            await expect(orders.delete("missing")).rejects.toThrow(
                ItemNotFoundException,
            );
        });

        // ----- transaction rollbacks -----

        it("rolls back the item insert when the order insert fails", async () => {
            await orders.create(makeOrder("order-1", makeCake("cake-1")));
            // same order id again, with a NEW cake: the cake insert succeeds,
            // then the order insert fails on the duplicate id
            await expect(
                orders.create(makeOrder("order-1", makeCake("cake-2"))),
            ).rejects.toThrow(InvalidItemException);
            await expect(cakes.get("cake-2")).rejects.toThrow(
                ItemNotFoundException,
            );
            expect(await cakes.getAll()).toHaveLength(1);
        });

        it("rolls back the order update when the item update fails", async () => {
            await orders.create(makeOrder("order-1", makeCake("cake-1"), 1));
            // the order row update succeeds, then the item update finds no
            // "cake-missing" row and throws
            await expect(
                orders.update(
                    makeOrder("order-1", makeCake("cake-missing"), 5),
                ),
            ).rejects.toThrow(ItemNotFoundException);
            expect((await orders.get("order-1")).getQuantity()).toBe(1);
        });
    });
});
