import { ID } from "../repository/iRepository";
import { IIdentifiableItem, IItem } from "./iItem";

export interface IOrder {
    getItem(): IItem;
    getPrice(): number;
    getQuantity(): number;
    getId(): string;
}

export interface IIdentifiableOrderItem extends IOrder, ID {
    getItem(): IIdentifiableItem;
}