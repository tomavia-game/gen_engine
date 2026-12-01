/**
 * Vehicles and mounts for open worlds (docs/OPENWORLD-ASSETS.md, list 1). One
 * directional sheet each (`dirs` job type). Each line:
 * id | name | prompt subject | VEHICLE_KINDS role | theme words.
 *
 * Paint colours are chosen with a strong single hue so traffic variety can come
 * from hue rotation. Subjects describe generic shapes only: no make, model,
 * badge or lettering of any real manufacturer.
 */
import type { VehicleKind } from "@gen/spec";

export interface VehicleDef {
  id: string;
  name: string;
  subject: string;
  kind: VehicleKind;
  themes: string[];
}

const parse = (lines: string[]): VehicleDef[] =>
  lines.map((l) => {
    const [id, name, subject, kind, themes] = l.split("|").map((s) => s.trim());
    return { id, name, subject, kind: kind as VehicleKind, themes: themes.split(",").map((s) => s.trim()).filter(Boolean) };
  });

export const VEHICLES: VehicleDef[] = parse([
  // car
  "veh_hatchback | Compact Hatchback | small rounded two-door compact hatchback car with sunny yellow paint, round headlights and dark windows | car | modern,city,civilian,small",
  "veh_sedan | Family Sedan | modern four-door family sedan car with smooth rounded lines, mid blue paint, slim headlights, body-coloured bumpers and dark windows | car | modern,city,civilian",
  "veh_taxi | Taxi | four-door taxi car with bright yellow paint, a black chequered band along the sides and a plain unlit box sign on the roof | car | modern,city,civilian,taxi",
  "veh_police_cruiser | Police Cruiser | four-door police patrol car with navy blue body and white doors, a red and blue light bar on the roof and a push bar on the front | car | modern,city,police,law,siren",
  "veh_station_wagon | Station Wagon | long boxy station wagon car with sage green paint, wood-look side panels and a roof rack | car | modern,suburbs,civilian,retro",
  "veh_ambulance | Ambulance | small boxy white ambulance van with a broad red stripe along the sides and red and blue roof lights | car | modern,city,medical,siren",
  // fast_car
  "veh_sports_coupe | Sports Coupe | low sleek two-door sports coupe with bright red paint and one wide white stripe over the bonnet and roof | fast_car | modern,city,fast,racing",
  "veh_muscle_car | Muscle Car | long-bonnet muscle car with deep orange paint, two black stripes and a raised bonnet scoop | fast_car | modern,retro,fast,racing",
  "veh_roadster | Roadster | small open-top two-seat roadster car with teal paint, tan leather seats and spoked wheels | fast_car | modern,retro,fast,open top",
  // heavy
  "veh_delivery_van | Delivery Van | tall boxy white delivery van with a sliding side door and a plain grey stripe | heavy | modern,city,delivery,van",
  "veh_box_truck | Box Truck | medium box truck with a red cab and a plain cream cargo box with a roll-up rear door | heavy | modern,city,truck,cargo",
  "veh_city_bus | City Bus | long city bus with green and cream paint, a row of big side windows and a flat front | heavy | modern,city,bus,transit",
  "veh_armoured_van | Armoured Police Van | heavy armoured police van with navy blue plating, small barred windows and a red and blue light bar | heavy | modern,city,police,law,armoured,siren",
  "veh_pickup | Pickup Truck | pickup truck with rust red paint, an open cargo bed and big wheels | heavy | modern,rural,truck,civilian",
  "veh_garbage_truck | Garbage Truck | garbage truck with green paint, a white cab and a big rear loader hopper | heavy | modern,city,truck,utility",
  // bike
  "veh_scooter | Motor Scooter | small motor scooter with mint green panels, a round headlight and a little seat, no rider | bike | modern,city,civilian,small",
  "veh_motorbike | Street Motorbike | street motorbike with a blue fuel tank, black seat and chrome exhaust, no rider | bike | modern,city,fast",
  "veh_dirt_bike | Dirt Bike | dirt bike with orange plastic panels, a high front mudguard and knobbly tyres, no rider | bike | modern,offroad,rural",
  // boat
  "veh_rowboat | Rowboat | small wooden rowboat with two oars resting inside and a plank seat | boat | water,rustic,fantasy,small",
  "veh_speedboat | Speedboat | motor speedboat with a white hull, an orange stripe, a small windscreen and an outboard motor | boat | modern,water,fast,harbor",
  "veh_sailboat | Sailboat | small sailboat with a blue wooden hull and one white triangular sail | boat | water,harbor,calm",
  "veh_pirate_sloop | Sloop | small wooden sloop ship with a dark brown hull, one patched grey square sail and a little crow's nest | boat | water,fantasy,adventure,ship,pirate",
  // mount
  "veh_brown_horse | Brown Horse | brown riding horse with a dark mane, a leather saddle and bridle, no rider | mount | fantasy,rural,animal,horse",
  "veh_grey_horse | Grey Horse | dapple grey riding horse with a white mane, a red saddle blanket and a saddle, no rider | mount | fantasy,rural,animal,horse",
  "veh_riding_lizard | Riding Lizard | giant green riding lizard with a frilled neck, a leather saddle and reins, no rider | mount | fantasy,animal,lizard,exotic",
  // cart
  "veh_covered_wagon | Covered Wagon | covered wagon with a cream canvas top and wooden wheels, pulled by one brown horse in harness, no driver | cart | fantasy,rural,western,cargo",
  // hover (and the rover, a car of science fiction games)
  "veh_hover_bike | Hover Bike | sleek hover bike with no wheels, white and purple panels and two glowing cyan thruster pads underneath, no rider | hover | scifi,future,fast",
  "veh_hover_car | Hover Car | rounded bubble-canopy hover car with no wheels, silver and teal body and glowing cyan pads underneath | hover | scifi,future,city",
  "veh_moon_rover | Moon Rover | six-wheeled moon rover buggy with a white and orange frame, an open seat and a dish antenna | car | scifi,space,rover",
]);

/** Generic wrecks, one per size class: the renderer draws every wrecked vehicle of that class with it. */
export const WRECKS: { id: string; name: string; subject: string; cls: VehicleKind }[] = [
  { id: "veh_wreck_car", name: "Burnt Car", subject: "a burnt-out car wreck, charred black and rust brown, windows gone, flat tyres, a thin wisp of grey smoke", cls: "car" },
  { id: "veh_wreck_truck", name: "Burnt Truck", subject: "a burnt-out box truck wreck, charred black and rust brown, cargo box crumpled, flat tyres, a thin wisp of grey smoke", cls: "heavy" },
  { id: "veh_wreck_bike", name: "Burnt Bike", subject: "a burnt-out motorbike wreck lying on its side, charred black and rust brown, bent frame", cls: "bike" },
];
