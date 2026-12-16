import { Pool, PoolConfig, types } from "pg";
import _once from "lodash/once";

// The columns are TIMESTAMP WITHOUT TIME ZONE and the database runs in UTC, so the stored values are UTC.
// By default pg reads them as the Node process's local time, which shifts every date by the local offset.
export function parseUtcTimestamp(value: string): Date {
  return new Date(`${value.replace(" ", "T")}Z`);
}

types.setTypeParser(types.builtins.TIMESTAMP, parseUtcTimestamp);

export const _getDBConnection = () => {
  const poolConfig: PoolConfig = {
    host: "localhost",
    port: 5555,
    user: "admin",
    password: "password",
    database: "database",
    ssl: false,
  };

  return new Pool(poolConfig);
};

export const getDBConnection = _once(_getDBConnection);
