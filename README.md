# Warranty Management System (CSC4161)

Backend only: NestJS, TypeORM, MySQL. Test everything in Swagger.

## Setup
1. Install Node 20+ and MySQL 8, and make sure MySQL is running.
2. Create an empty database: `CREATE DATABASE warranty_db CHARACTER SET utf8mb4;`
3. Run `npm install`.
4. Copy `.env.example` to `.env` and put your own MySQL password in it.
5. Run `npm run start:dev`.
6. The 9 tables are created automatically in `warranty_db`.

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
`npm run lint:check`, `npm run typecheck`, `npm test`, `npm run build`, then a Docker start-up test.

## Roles
ADMIN, SELLER, TECHNICIAN, CUSTOMER (see `src/common/enums/role.enum.ts`).

## Team rules
- One branch per member, merge into `main` through a pull request.
- Edit only your own module folders.
- Never commit `.env` or `node_modules`.
- See the Team Workflow document for the full plan.