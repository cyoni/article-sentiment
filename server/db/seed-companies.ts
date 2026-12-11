import { getDatabasePath, serverDirectory } from "../config.ts";
import { openDatabase } from "./connection.ts";
import { readFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { CompanyDetails } from "../lib/types.ts";
import { errorMessage } from "../lib/errors.ts";

const seedFilePath = process.env.COMPANIES_FILE ?? join(serverDirectory, "data", "seed", "companies.json");

function normalizeCompanyName(name: string) {
  return name.replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
}

function readCompanies(filePath: string): CompanyDetails[] {
  const contents = readFileSync(filePath, "utf8").trim();
  if (!filePath.toLowerCase().endsWith(".json")) {
    return contents.split(/\r?\n/).map(normalizeCompanyName).filter(Boolean)
      .map((name) => ({ name, domain: null, sector: null, description: null }));
  }

  const records: unknown = JSON.parse(contents);
  if (!Array.isArray(records)) throw new Error("The company seed JSON must contain an array");

  return records.map((entry: unknown, index) => {
    if (!entry || typeof entry !== "object") throw new Error(`Invalid company record at position ${index + 1}`);
    const { name, domain, sector, description } = entry as Record<string, unknown>;
    if (typeof name !== "string" || !normalizeCompanyName(name)) {
      throw new Error(`Missing company name at position ${index + 1}`);
    }
    for (const value of [domain, sector, description]) {
      if (value != null && typeof value !== "string") {
        throw new Error(`Invalid company metadata at position ${index + 1}`);
      }
    }
    return {
      name: normalizeCompanyName(name),
      domain: typeof domain === "string" ? domain : null,
      sector: typeof sector === "string" ? sector : null,
      description: typeof description === "string" ? description : null,
    };
  });
}

function normalizeExistingCompanyNames(database: DatabaseSync) {
  const companies = database.prepare("SELECT id, name FROM companies").all();
  const existingNames = new Set(companies.map((company) => company.name));
  const updateName = database.prepare("UPDATE companies SET name = ? WHERE id = ?");

  for (const company of companies) {
    const normalizedName = normalizeCompanyName(String(company.name));
    if (normalizedName === company.name || existingNames.has(normalizedName)) continue;
    updateName.run(normalizedName, company.id);
    existingNames.delete(company.name);
    existingNames.add(normalizedName);
  }
}

function main() {
  const companies = readCompanies(seedFilePath);
  mkdirSync(dirname(getDatabasePath()), { recursive: true });
  const database = openDatabase();

  try {
    const existingCompaniesTable = database
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'companies'")
      .get();
    if (!existingCompaniesTable) throw new Error("The companies table does not exist. Run npm run db:migrate first.");

    const upsert = database.prepare(`
      INSERT INTO companies (name, domain, sector, description, is_active)
      VALUES (?, ?, ?, ?, 1)
      ON CONFLICT(name) DO UPDATE SET
        domain = COALESCE(excluded.domain, companies.domain),
        sector = COALESCE(excluded.sector, companies.sector),
        description = COALESCE(excluded.description, companies.description),
        is_active = 1
    `);

    database.exec("BEGIN");
    try {
      normalizeExistingCompanyNames(database);
      for (const company of companies) {
        upsert.run(company.name, company.domain, company.sector, company.description);
      }
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  } finally {
    database.close();
  }

  console.log(`Seeded ${companies.length} companies from ${seedFilePath}`);
}

try {
  main();
} catch (error) {
  console.error(errorMessage(error));
  process.exitCode = 1;
}
