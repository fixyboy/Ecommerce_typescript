import { ItemCategory } from "../model/iItem";
import { IOrder } from "../model/iOrder";
import { JSONBookMapper } from "./Book.mapper";
import { CSVCakeMapper } from "./Cake.mapper";
import { IMapper } from "./IMapper";
import {
    CSVOrderMapper,
    JSONOrderMapper,
    XMLOrderMapper,
} from "./Order.mapper";
import { XMLToyMapper } from "./Toy.mapper";

// Each category's orders arrive in their own file format:
// cakes as CSV (a row = an array of strings), books as JSON and toys as XML
// (a row = an object of strings). The factory hides which mapper pair goes with
// which category, so callers never write `new CSVOrderMapper(new CSVCakeMapper())`.
export class MapperFactory {
    // Overloads: when the category is known at compile time, the return type says
    // exactly which row type the mapper accepts, so TypeScript can still check it.
    static createOrderMapper(
        category: ItemCategory.CAKE,
    ): IMapper<string[], IOrder>;
    static createOrderMapper(
        category: ItemCategory.BOOK | ItemCategory.TOY,
    ): IMapper<Record<string, string>, IOrder>;
    // When the category is only known at run time (e.g. from an API request).
    static createOrderMapper(
        category: ItemCategory,
    ): IMapper<string[], IOrder> | IMapper<Record<string, string>, IOrder>;
    static createOrderMapper(
        category: ItemCategory,
    ): IMapper<string[], IOrder> | IMapper<Record<string, string>, IOrder> {
        switch (category) {
            case ItemCategory.CAKE:
                return new CSVOrderMapper(new CSVCakeMapper());
            case ItemCategory.BOOK:
                return new JSONOrderMapper(new JSONBookMapper());
            case ItemCategory.TOY:
                return new XMLOrderMapper(new XMLToyMapper());
            default:
                // a value from outside (a request, a file) can be anything at run time
                throw new Error(`No order mapper for category "${category}"`);
        }
    }
}
