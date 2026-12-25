import { it } from "vitest";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { staticCheck } from "./static";
it("x", () => {
  for (const [name, make] of Object.entries(shapeFixtures)) {
    const { issues } = staticCheck(make());
    console.log("##", name, "\n" + issues.map((i) => `${i.severity} ${i.code} ${i.path}: ${i.message}`.slice(0, 260)).join("\n"));
  }
});
