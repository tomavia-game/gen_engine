import type { Config } from "../config";
import { AwsStorage } from "./aws";
import { LocalStorage } from "./local";
import type { Storage } from "./types";

export * from "./types";
export { LocalStorage } from "./local";
export { AwsStorage } from "./aws";

export function createStorage(cfg: Config): Storage {
  if (cfg.storage === "aws") {
    return new AwsStorage({
      region: cfg.region,
      tableName: cfg.tableName!,
      bucketName: cfg.bucketName!,
      cdnBase: cfg.cdnBase!,
    });
  }
  return new LocalStorage(cfg.dataDir, cfg.libraryDir, cfg.publicBaseUrl);
}
