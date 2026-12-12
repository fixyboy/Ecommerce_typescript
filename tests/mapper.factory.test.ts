import { MapperFactory } from "../src/mappers/Mapper.factory";
import { Book } from "../src/model/book.model";
import { Cake } from "../src/model/cake.model";
import { ItemCategory } from "../src/model/iItem";
import { Toy } from "../src/model/toy.model";

describe("MapperFactory", () => {
    it("gives a CSV mapper for cakes", () => {
        const row = [
            "0",
            "Sponge",
            "Vanilla",
            "Cream",
            "20",
            "2",
            "Buttercream",
            "Vanilla",
            "Sprinkles",
            "Multi-color",
            "Happy Birthday",
            "Round",
            "Nut-Free",
            "Organic Ingredients",
            "Standard Box",
            "50",
            "1",
        ];
        const order = MapperFactory.createOrderMapper(ItemCategory.CAKE).map(
            row,
        );
        expect(order.getId()).toBe("0");
        expect(order.getPrice()).toBe(50);
        expect(order.getQuantity()).toBe(1);
        expect(order.getItem()).toBeInstanceOf(Cake);
    });

    it("gives a JSON mapper for books", () => {
        const row = {
            "Order ID": "2001",
            "Book Title": "Edge of Eternity",
            Author: "Dan Brown",
            Genre: "Science Fiction",
            Format: "Paperback",
            Language: "French",
            Publisher: "Oxford Press",
            "Special Edition": "Signed Copy",
            Packaging: "Eco-Friendly Packaging",
            Price: "12",
            Quantity: "5",
        };
        const order = MapperFactory.createOrderMapper(ItemCategory.BOOK).map(
            row,
        );
        expect(order.getId()).toBe("2001");
        expect(order.getPrice()).toBe(12);
        expect(order.getItem()).toBeInstanceOf(Book);
    });

    it("gives an XML mapper for toys", () => {
        const row = {
            OrderID: "5001",
            Type: "Plush Toy",
            AgeGroup: "13+",
            Brand: "FunTime",
            Material: "Fabric",
            BatteryRequired: "Yes",
            Educational: "Yes",
            Price: "247",
            Quantity: "7",
        };
        const order = MapperFactory.createOrderMapper(ItemCategory.TOY).map(
            row,
        );
        expect(order.getId()).toBe("5001");
        expect(order.getQuantity()).toBe(7);
        expect(order.getItem()).toBeInstanceOf(Toy);
    });

    it("throws for a category it doesn't know", () => {
        // what an invalid value from an API request would look like at run time
        expect(() =>
            MapperFactory.createOrderMapper("plant" as ItemCategory),
        ).toThrow('No order mapper for category "plant"');
    });
});
