import { describe, expect, it } from "vitest";
import { attributesAgree, attributesOf, coloursAgree } from "./attributes";

const vals = (look: string) => Object.fromEntries(Object.entries(attributesOf(look)).map(([g, s]) => [g, [...s].sort()]));

describe("look attributes", () => {
  it("folds synonyms, adjective and plural forms onto one value per group", () => {
    expect(vals("crimson cape, scarlet plume")).toMatchObject({ colour: ["red"] });
    expect(vals("golden crown")).toMatchObject({ colour: ["gold"] });
    expect(vals("grey wolf")).toEqual(vals("gray wolf"));
    expect(vals("frozen knight with icy spikes")).toMatchObject({ element: ["ice"] });
    expect(vals("wooden shield")).toMatchObject({ material: ["wood"] });
    expect(vals("spits flames")).toMatchObject({ element: ["fire"] });
    expect(vals("covered in vines")).toMatchObject({ element: ["nature"] });
    expect(vals("enormous towering ogre")).toMatchObject({ size: ["huge", "tall"] });
    expect(vals("iron and bronze armour")).toMatchObject({ material: ["metal"] });
    expect(vals("stone golem")).toMatchObject({ element: ["earth"], material: ["stone"] });
    expect(vals("frost-covered boar")).toMatchObject({ element: ["ice"] });
  });

  it("matches whole words only", () => {
    expect(vals("tired bored hired")).toEqual({ colour: [], element: [], size: [], material: [] });
    expect(vals("fired icebox")).toMatchObject({ colour: [], element: [] });
    expect(vals("hair chair")).toMatchObject({ element: [] });
    expect(vals("Bluebell the reddest")).toMatchObject({ colour: [] });
    expect(vals("")).toEqual({ colour: [], element: [], size: [], material: [] });
  });

  it("leaves out modifiers that are usually not elements", () => {
    expect(vals("dark green cloak, light armour")).toEqual({ colour: ["green"], element: [], size: [], material: [] });
  });
});

describe("attributesAgree", () => {
  const NEED = "red dragon, huge wings, fire breath, scaly";
  it("a candidate that contradicts the need fails", () => {
    expect(attributesAgree(NEED, "blue dragon, huge wings, ice breath, scaly")).toBe(false);
    expect(attributesAgree(NEED, "red dragon, tiny wings, fire breath")).toBe(false);
    expect(attributesAgree("wooden crate", "metal crate")).toBe(false);
  });
  it("a candidate that lacks a value the need names fails", () => {
    expect(attributesAgree(NEED, "dragon, huge wings, fire breath, scaly")).toBe(false);
    expect(attributesAgree("red dragon", "dragon")).toBe(false);
  });
  it("shared values, synonyms and extra values agree", () => {
    expect(attributesAgree(NEED, "crimson dragon, giant wings, flaming breath")).toBe(true);
    expect(attributesAgree("red dragon", "red and gold dragon")).toBe(true);
  });
  it("a group the need does not name does not constrain the candidate", () => {
    expect(attributesAgree("dragon with wings", NEED)).toBe(true);
    expect(attributesAgree("", "blue ice golem")).toBe(true);
  });
});

describe("coloursAgree", () => {
  it("both name the same colour, or neither names one", () => {
    expect(coloursAgree("red golem", "scarlet golem")).toBe(true);
    expect(coloursAgree("moss golem", "huge golem")).toBe(true);
    expect(coloursAgree("moss golem", "green golem")).toBe(false);
    expect(coloursAgree("red golem", "golem")).toBe(false);
    expect(coloursAgree("red golem", "blue golem")).toBe(false);
  });
});
