import { Pool, PoolConfig } from "pg";
import _once from "lodash/once";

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
