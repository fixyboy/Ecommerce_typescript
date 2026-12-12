import logger from './util/logger';
import { CakeOrderRepository } from './repository/file/Cake.order.repository';
import config from './config/index';
import { Database } from 'sqlite3';
import { open } from 'sqlite';
import { OrderRepository } from './repository/sqlite/Order.repository';
import { Initializable, InitializableRepository, IRepository } from './repository/iRepository';
import { IOrder } from './model/iOrder';
import { CakeBuilder, IdentifiableCakeBuilder } from './builders/cake.builder';
import { CakeRepository } from './repository/sqlite/Cake.order.repository';
import { IdentifiableOrderItemBuilder, OrderBuilder } from './builders/order.builder';

const path = config.storage.csv.cake;

// async function main() {

//     const repository = new CakeOrderRepository(path);
//     const data = await repository.get("17");
//     logger.info("list of orders %o", data);
// }

async function DBSandbox() {

    const dbOrder = new OrderRepository(new CakeRepository());
    await dbOrder.init();
    // create identifiable cake
    const cake = CakeBuilder.newBuilder()
        .setType("Birthday")
        .setFlavor("Chocolate")
        .setFilling("Vanilla")
        .setSize(8)
        .setLayers(2)
        .setFrostingType("Buttercream")
        .setFrostingFlavor("Chocolate")
        .setDecorationType("Sprinkles")
        .setDecorationColor("Rainbow")
        .setCustomMessage("Happy Birthday!")
        .setShape("Round")
        .setAllergies("None")
        .setSpecialIngredients("None")
        .setPackagingType("Box")
        .build();
    const idCake = IdentifiableCakeBuilder.newBuilder()
        .setCake(cake)
        .setId(Math.random().toString(36).slice(2, 12))
        .build();

    //create identifiable order
    const order = OrderBuilder.newBuilder()
        .setItem(cake)
        .setPrice(29.99)
        .setQuantity(1)
        .setId(Math.random().toString(36).slice(2, 12))
        .build();
    const idOrder = IdentifiableOrderItemBuilder.newBuilder().setItem(idCake).setOrder(order).build();

    await dbOrder.create(idOrder);
    // await dbOrder.delete(idOrder.getId());
    
    await dbOrder.update(idOrder);

}

//main();

DBSandbox().catch((error) => {
    logger.error("Error in DBSandbox: %o", error);
});
