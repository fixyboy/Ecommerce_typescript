import { IdentifiableToyBuilder, ToyBuilder } from "../builders/toy.builder";
import { IdentifiableToy, Toy } from "../model/toy.model";
import { IMapper } from "./IMapper";

export class XMLToyMapper implements IMapper<Record<string, string>, Toy> {
    map(data: Record<string, string>): Toy {
        return ToyBuilder.newBuilder()
        .setToyType(data.Type)
        .setAgeGroup(data.AgeGroup)
        .setBrand(data.Brand)
        .setMaterial(data.Material)
        .setBatteryRequired(data.BatteryRequired)
        .setEducational(data.Educational)
        .build();
    }

    reverseMap(data: Toy): Record<string, string> {
        return {
            Type: data.getToyType(),
            AgeGroup: data.getAgeGroup(),
            Brand: data.getBrand(),
            Material: data.getMaterial(),
            BatteryRequired: data.getBatteryRequired(),
            Educational: data.getEducational()
        };
    }
}
// One row of the toy table, as Postgres returns it (snake_case columns).
export interface PostgresToy {
    id: string;
    toy_type: string;
    age_group: string;
    brand: string;
    material: string;
    battery_required: string;
    educational: string;
}

export class PostgresToyMapper implements IMapper<PostgresToy, IdentifiableToy> {
    map(data: PostgresToy): IdentifiableToy {
        return IdentifiableToyBuilder.newBuilder()
            .setToy(
                ToyBuilder.newBuilder()
                    .setToyType(data.toy_type)
                    .setAgeGroup(data.age_group)
                    .setBrand(data.brand)
                    .setMaterial(data.material)
                    .setBatteryRequired(data.battery_required)
                    .setEducational(data.educational)
                    .build(),
            )
            .setId(data.id)
            .build();
    }
    reverseMap(data: IdentifiableToy): PostgresToy {
        return {
            id: data.getId(),
            toy_type: data.getToyType(),
            age_group: data.getAgeGroup(),
            brand: data.getBrand(),
            material: data.getMaterial(),
            battery_required: data.getBatteryRequired(),
            educational: data.getEducational(),
        };
    }
}
