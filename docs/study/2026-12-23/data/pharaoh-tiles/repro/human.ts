import { readFileSync } from "node:fs";
import * as V from "../../../../packages/verify/src/index";
console.log(Object.keys(V).filter(k=>/play|bot|human/i.test(k)));
