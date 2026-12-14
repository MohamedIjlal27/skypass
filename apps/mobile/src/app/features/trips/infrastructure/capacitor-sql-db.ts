import type { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { SecureAuth } from '@skypass/secure-auth';
import type { SqlDb } from './sql-trip-store';

const DATABASE = 'skypass_trips';

/**
 * SQLCipher database, opened lazily on first use. The passphrase comes from the native plugin; the
 * SQLite plugin keeps its own copy in the Keychain / encrypted preferences, which it needs to reopen the file.
 */
export class CapacitorSqlDb implements SqlDb {
  private connection: Promise<SQLiteDBConnection> | undefined;

  exec(sql: string): Promise<void> {
    return this.open()
      .then((db) => db.execute(sql))
      .then(() => undefined);
  }

  run(sql: string, params: (string | number)[] = []): Promise<void> {
    return this.open()
      .then((db) => db.run(sql, params))
      .then(() => undefined);
  }

  async query<T extends Record<string, unknown>>(
    sql: string,
    params: (string | number)[] = [],
  ): Promise<T[]> {
    const db = await this.open();
    return ((await db.query(sql, params)).values ?? []) as T[];
  }

  private open(): Promise<SQLiteDBConnection> {
    this.connection ??= this.connect().catch((error) => {
      this.connection = undefined;
      throw error;
    });
    return this.connection;
  }

  private async connect(): Promise<SQLiteDBConnection> {
    // Loaded on demand: the plugin's web fallback is large and the browser build never reaches this code.
    const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite');
    const sqlite = new SQLiteConnection(CapacitorSQLite);
    if (!(await sqlite.isSecretStored()).result) {
      await sqlite.setEncryptionSecret((await SecureAuth.getDatabaseKey()).key);
    }
    const db = await sqlite.createConnection(DATABASE, true, 'secret', 1, false);
    await db.open();
    return db;
  }
}
