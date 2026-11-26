# NSSF Project Management System

This repository contains:

- A Laravel 13 REST API in `backend/`
- A React 19 and Vite frontend in `frontend/`
- API and Postman documentation in `docs/`

## Step 1: Install the prerequisites

Install these tools before cloning the project:

1. PHP 8.3 or later, including the PostgreSQL PDO extension
2. Composer
3. PostgreSQL
4. Node.js 20.19 or later with npm
5. Git

Confirm the installations:

```bash
php --version
composer --version
psql --version
node --version
npm --version
git --version
```

Automated tests use the dedicated PostgreSQL database configured in `backend/.env.testing`. Never point the test environment at a development or production database.

## Step 2: Clone the project

Open a terminal in the directory where you keep projects:

```bash
git clone <REPOSITORY_URL>
cd project-mgmt-system
```

Replace `<REPOSITORY_URL>` with the actual GitHub or GitLab repository URL.

## Step 3: Create the PostgreSQL database

Create a local PostgreSQL database for the application. For example:

```sql
CREATE DATABASE project_mgmt;
```

Use your own PostgreSQL username and password in the backend environment file.

## Step 4: Set up the Laravel backend

Move into the backend directory and install the locked dependencies:

```bash
cd backend
composer install
```

Create the local environment file:

```bash
cp .env.example .env
php artisan key:generate
```

On Windows Command Prompt, use:

```bat
copy .env.example .env
php artisan key:generate
```

Update these values in `backend/.env`:

```env
APP_URL=http://127.0.0.1:8000

DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=project_mgmt
DB_USERNAME=postgres
DB_PASSWORD=your_postgresql_password
```

Create the tables and seed the five official NSSF roles, permissions, Project Admin account, catalogue activities, and settings:

```bash
php artisan migrate
php artisan db:seed
```

The development Project Admin created by the seeder is:

```text
Email: sa@example.com
Password: password
```

Change this password before using the application outside local development.

## Step 5: Set up the React frontend

Open another terminal from the repository root:

```bash
cd frontend
npm ci
```

`npm ci` installs the exact versions recorded in `frontend/package-lock.json`.

## Step 6: Run the project locally

Keep the following processes in separate terminals.

### Backend API

From `backend/`:

```bash
php artisan serve
```

The API runs at:

```text
http://127.0.0.1:8000/api
```

### Frontend

From `frontend/`:

```bash
npm run dev
```

Vite displays the frontend URL in the terminal, normally `http://localhost:5173`.

### Computed notifications

Notifications are computed from pending project workflow items and activity deadlines when `GET /api/notifications` is requested. They do not use a notifications table or a scheduled generation task. Each item includes an `action_url` pointing to the relevant backend resource.

All uploaded project documents and test-evidence files must be PDFs (maximum 10 MB).

## Step 7: Run checks and tests

### Backend tests

From `backend/`:

```bash
php artisan test
```

The test configuration uses the dedicated PostgreSQL database in `backend/.env.testing`. Confirm the database name before running the suite:

```bash
php artisan db:show --env=testing
php artisan test --env=testing
```

See [Ubuntu Staging Deployment Guide](docs/UBUNTU_STAGING_DEPLOYMENT_GUIDE.md) when publishing the API for frontend integration.

### Backend formatting

```bash
vendor/bin/pint --test
```

To apply formatting fixes:

```bash
vendor/bin/pint
```

### Frontend lint and build

From `frontend/`:

```bash
npm run lint
npm run build
```

## Step 8: Test the API in Postman

Use these documents:

- [Step-by-Step Postman Testing Guide](docs/POSTMAN_TESTING_GUIDE.md)
- [Complete API Reference](docs/COMPLETE_API_REFERENCE.md)

To inspect the routes directly:

```bash
cd backend
php artisan route:list --path=api
```

## Safe Git workflow

Do not develop directly on `main` or `master`. Use a feature branch.

### Start a task

```bash
git switch main
git pull origin main
git switch -c feature/my-feature-name
```

If your Git version does not support `git switch`, use:

```bash
git checkout main
git pull origin main
git checkout -b feature/my-feature-name
```

### Review and save your work

Check changes before staging them:

```bash
git status
git diff
```

Stage only the files that belong to the task when possible:

```bash
git add path/to/file
git commit -m "Describe the completed change"
git push -u origin feature/my-feature-name
```

Open a Pull Request or Merge Request in GitHub/GitLab. A team member should review the changes before they are merged into the main branch.

## Common problems

### Laravel cannot connect to PostgreSQL

Confirm PostgreSQL is running and verify `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` in `backend/.env`.

Clear cached configuration after changing `.env`:

```bash
cd backend
php artisan config:clear
```

### `could not find driver`

Enable the appropriate PHP extension:

- `pdo_pgsql` for the application PostgreSQL database
- `pdo_sqlite` for the automated test database

### Port already in use

Start Laravel on another port:

```bash
php artisan serve --port=8001
```

Update the frontend API URL if the frontend is configured to call a different backend port.

## Permanent activity RTMs

Every implementation activity has one permanent RTM in `activity_rtms`; `activity_rtm_cycles` preserves every submission, return and approval cycle. Requirements remain linked to their activity through `plan_activity_id`. Review and change-control decisions use the activity RTM status, while `projects.rtm_status` is an aggregate retained for existing clients.

Use the activity-specific submit, approve and return routes under `/api/projects/{project}/implementation-plan/activities/{activity}/rtm`. PR reviews requirements individually, and approval of the final outstanding requirement completes that activity's review. Draft activities remain editable even while another activity is approved or under review. The project aggregate becomes approved only when every activity RTM is approved; only then can PCA recommendation and Execution proceed.

`GET /api/projects/{project}/rtm` returns the complete matrix and permanent activity metadata/history in `rtm.activities`. Activity RTMs can be exported through `/api/reports/projects/{project}/activities/{activity}/rtm/excel` and `/pdf`. The earlier `/rtm/submit`, `/approve` and `/return` routes remain compatible when supplied with `plan_activity_id`.

SRS uploads require a successfully created requirement ID. For `type=srs`, `POST /api/projects/{project}/documents` requires `project_requirement_id`; clients must not upload after an HTTP 202 pending-transaction response.

Deployment requires `php artisan migrate --force` in `backend/`. The additive migration preserves existing project data and backfills one activity RTM per existing activity. See `docs/ACTIVITY_RTM_WORKFLOW.md` for the complete contract.
