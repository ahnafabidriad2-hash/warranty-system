# Warranty Management System (CSC4161)

Backend only: NestJS, TypeORM, MySQL. Test everything in Swagger.

## Setup
1. Install Node 20+ and MySQL 8, and make sure MySQL is running.
2. Create an empty database: `CREATE DATABASE warranty_db CHARACTER SET utf8mb4;`
3. Run `npm install`.
4. Copy `.env.example` to `.env` and put your own MySQL password in it.
5. Run `npm run start:dev`.
6. The migrations run when the app starts and create the 13 tables in `warranty_db`.

## Database migrations
TypeORM no longer changes tables by itself (`synchronize` is off). Every table change is a file in `src/migrations`. The app runs the new files when it starts, and the `migrations` table remembers which ones are done.

**Your database is from before migrations?** The app stops with `Table 'categories' already exists`. Stop the app and run this once. It keeps your data:
- Without Docker: `npm run db:adopt`
- With Docker: `docker compose run --build --rm api sh -c "npx typeorm schema:sync -d dist/data-source.js && npx typeorm migration:run --fake -d dist/data-source.js"`

It brings old tables up to date, then marks the migrations as done. Use it only on your own computer, never on the live database.

**You changed an entity?**
1. Start the app once, so your database has all the older migrations.
2. Run `npm run migration:generate -- src/migrations/AddPhoneToUsers`, with a name that says what you changed.
3. Read the new file. Renaming a column shows up as `DROP` and `ADD`, which deletes its data. Change that to `RENAME COLUMN` by hand.
4. Start the app to run it, then commit the file together with the entity.

| Command | What it does |
|---|---|
| `npm run migration:show` | Lists the migrations, `[X]` means done |
| `npm run migration:run` | Runs the new ones without starting the app |
| `npm run migration:revert` | Undoes the last one. Undoing `InitialSchema` deletes all tables. |

**Online database:** set `DB_SSL=true` if the host needs an encrypted connection. If it also gives a CA certificate, put it in `DB_SSL_CA`.

## Run with Docker
Needs only Docker Desktop, no Node or MySQL on your machine.
1. Copy `.env.example` to `.env`. Fill in `DB_PASSWORD` and `JWT_SECRET`. The other values can stay as they are.
2. Run `docker compose up --build`.
3. Open Swagger at http://localhost:3000/api.

- Compose uses its own MySQL, separate from the one on your machine. It ignores `DB_HOST`, `DB_PORT` and `DB_USERNAME` from `.env`.
- Load the test data (Git Bash): `docker compose exec -T db sh -c 'mysql -uwarranty -p"$MYSQL_PASSWORD"' < database/test-data.sql`. It expects `DB_NAME=warranty_db`.
- Uploaded files are kept in a Docker volume, not in the project folder.
- Stop: `docker compose down`. Your data and uploaded files stay.
- MySQL keeps the `DB_PASSWORD` from the first run. To change it, run `docker compose down -v` first. This deletes the Docker database and the uploaded files.

## Checks before you push
GitHub runs these on every push and pull request (`.github/workflows/ci.yml`):
`npm run lint:check`, `npm run typecheck`, `npm test`, `npm run build`, then a Docker start-up test. That test also fails if an entity was changed without a migration.

## Roles
ADMIN, SELLER, TECHNICIAN, CUSTOMER (see `src/common/enums/role.enum.ts`).

## Team rules
- One branch per member, merge into `main` through a pull request.
- Edit only your own module folders.
- Never commit `.env` or `node_modules`.
- See the Team Workflow document for the full plan.