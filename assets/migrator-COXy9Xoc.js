import { t as readMigrationFiles } from "./migrator-CqIGuRKl.js";
// ../../node_modules/drizzle-orm/pglite/migrator.js
async function migrate(db, config) {
	const migrations = readMigrationFiles(config);
	await db.dialect.migrate(migrations, db.session, config);
}
export { migrate };
