import { DatabaseSync, type DatabaseSyncOptions } from "node:sqlite";
import { getDatabasePath } from "../config.ts";

export function openDatabase(options: DatabaseSyncOptions = {}) {
  return new DatabaseSync(getDatabasePath(), options);
}

export function readDatabase<T>(read: (database: DatabaseSync) => T) {
  const database = openDatabase({ readOnly: true });
  try {
    return read(database);
  } finally {
    database.close();
  }
}
