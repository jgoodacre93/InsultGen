import { SQLDatabase } from "encore.dev/storage/sqldb";

export const insultDB = new SQLDatabase("insult", {
  migrations: "./migrations",
});
