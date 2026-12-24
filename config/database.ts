import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/lucid'

const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_DATABASE, NODE_ENV } = process.env
const isProduction = NODE_ENV === 'production'
// Tests use a separate SQLite file so they never touch the development database
const sqliteFile = NODE_ENV === 'test' ? 'db.test.sqlite3' : 'db.sqlite3'

const dbConfig = defineConfig({
  connection: isProduction ? 'postgres' : 'sqlite',
  connections: {
    sqlite: {
      client: 'better-sqlite3',
      connection: {
        filename: app.tmpPath(sqliteFile),
      },
      useNullAsDefault: true,
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
    },

    postgres: {
      client: 'pg',
      connection: {
        connectionString: `postgresql://${DB_USER}.${DB_HOST}:${DB_PASSWORD}@aws-1-sa-east-1.pooler.supabase.com:${DB_PORT}/${DB_DATABASE}`,
        ssl: {
          rejectUnauthorized: false,
        },
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
    },
  },
})

export default dbConfig
