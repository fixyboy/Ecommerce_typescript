import { IdentifiableOrderItemBuilder, OrderBuilder } from "../builders/order.builder";
import { IIdentifiableItem, IItem } from "../model/iItem";
import { IIdentifiableOrderItem, IOrder } from "../model/iOrder";
import { IMapper } from "./IMapper";


export class CSVOrderMapper implements IMapper<string[], IOrder> {
    constructor(private itemMapper: IMapper<string[], IItem> ) {

    }
    map(data: string[]): IOrder {
        const dataLength = data.length;
        const item: IItem = this.itemMapper.map(data);
        return OrderBuilder.newBuilder()
            .setId(data[0])
            .setQuantity(parseInt(data[dataLength - 1], 10))
            .setPrice(parseInt(data[dataLength - 2], 10))
            .setItem(item)
            .build();
    }

    reverseMap(data: IOrder): string[] {
        const itemData = this.itemMapper.reverseMap(data.getItem());
        return [
            data.getId(),
            ...itemData,
            data.getPrice().toString(),
            data.getQuantity().toString()
        ];
    }

}

export class XMLOrderMapper implements IMapper<Record<string, string>, IOrder> {
    constructor(private itemMapper: IMapper<Record<string, string>, IItem> ) {

    }
    map(data: Record<string, string>): IOrder {
        const item: IItem = this.itemMapper.map(data);
        return OrderBuilder.newBuilder()
            .setId(data.OrderID)
            .setQuantity(parseInt(data.Quantity, 10))
            .setPrice(parseInt(data.Price, 10))
            .setItem(item)
            .build();
    }

    reverseMap(data: IOrder): Record<string, string> {
        const itemData = this.itemMapper.reverseMap(data.getItem());
        return {
            ...itemData,
            OrderID: data.getId(),
            Price: data.getPrice().toString(),
            Quantity: data.getQuantity().toString()
        };
    }
}

export class JSONOrderMapper implements IMapper<Record<string, string>, IOrder> {
    constructor(private itemMapper: IMapper<Record<string, string>, IItem> ) {

    }
    map(data: Record<string, string>): IOrder {
        const item: IItem = this.itemMapper.map(data);
        return OrderBuilder.newBuilder()
            .setId(data["Order ID"])
            .setQuantity(parseInt(data["Quantity"], 10))
            .setPrice(parseInt(data["Price"], 10))
            .setItem(item)
            .build();
    }

    reverseMap(data: IOrder): Record<string, string> {
        const itemData = this.itemMapper.reverseMap(data.getItem());
        return {
            ...itemData,
            "Order ID": data.getId(),
            "Price": data.getPrice().toString(),
            "Quantity": data.getQuantity().toString()
        };
    }
}
export interface SQLiteOrder {
    id: string;
    quantity: number;
    price: number;
    item_category: string;
    item_id: string;
}

export class SQLiteOrderMapper implements IMapper<{data: SQLiteOrder, item: IIdentifiableItem}, IIdentifiableOrderItem> {
    map({data, item}: {data: SQLiteOrder, item: IIdentifiableItem}): IIdentifiableOrderItem {
        const order = OrderBuilder.newBuilder()
            .setId(data.id)
            .setPrice(data.price)
            .setQuantity(data.quantity)
            .setItem(item)
            .build();

        return IdentifiableOrderItemBuilder.newBuilder().setOrder(order).setItem(item).build();
        
    }
    reverseMap(data: IIdentifiableOrderItem): {data: SQLiteOrder, item: IIdentifiableItem} {
        return {
            data: {
                id: data.getId(),
                quantity: data.getQuantity(),
                price: data.getPrice(),
                item_category: data.getItem().getCategory(),
                item_id: data.getItem().getId()
            },
            item: data.getItem()
        };
    }
}