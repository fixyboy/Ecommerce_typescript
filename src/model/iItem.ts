import { ID } from "../repository/iRepository";


export interface IItem {
    getCategory(): ItemCategory;
}
export interface IIdentifiableItem extends IItem, ID {
}

export enum ItemCategory {
    CAKE = "cake",
    BOOK = "book",
    TOY = "toy"
}