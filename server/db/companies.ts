import type { DatabaseSync } from "node:sqlite";
import type { Company, CompanyIdentity } from "../lib/types.ts";

export function prepareCompanyLookup(database: DatabaseSync) {
  const select = database.prepare(
    "SELECT id, name, domain, sector, description FROM companies WHERE id = ?",
  );
  return (id: number) => select.get(id) as unknown as Company | undefined;
}

export function listActiveCompanyIdentities(database: DatabaseSync) {
  return database.prepare("SELECT id, name FROM companies WHERE is_active = 1 ORDER BY id")
    .all() as unknown as CompanyIdentity[];
}
