# Natheelco TaskFlow

## Run locally

```bash
npm install
npm --prefix ../Backend start
```

Copy `.env.example` to `.env` before building or deploying. For local development the frontend API client uses the Vite proxy to the local backend.

In another terminal:

```bash
npm run dev
```

Open the local URL printed by Vite. The development server proxies API requests to `http://localhost:8889`; its predev build configures Cash & Bank to use that proxy too. Create an admin PIN on first launch. Both TaskFlow and Cash & Bank require backend authentication and persist records through the API.

## Production configuration

Set `VITE_API_URL` to the deployed backend origin (the supplied default is `https://backend-omega-one-50.vercel.app`) in the frontend deployment environment. Production builds fail when this setting is missing. Local development uses the Vite proxy to the local backend. Configure the backend's `FRONTEND_ORIGINS` with the exact deployed frontend origin so browser authentication and API requests are accepted.

## Build and preview

```bash
npm run build
npm run preview
```

The production frontend build and `/cash-bank/` dashboard are bundled together. Both apps save records and files through the authenticated backend API. Configure the backend database and private file storage as described in `../Backend/README.md`.

## Deploy with Docker and Jenkins

The frontend ships as a static bundle served by nginx in a Docker container. Jenkins builds and deploys it on the VPS.

| File | Purpose |
| --- | --- |
| `Dockerfile` | Multi-stage build: `test` (typecheck + unit tests), `build` (Vite bundle), `runtime` (unprivileged nginx on port 8080) |
| `docker/nginx.conf` | Serves TaskFlow at `/` and Cash & Bank at `/cash-bank/`, with client-side route fallbacks, asset caching and `/healthz` |
| `Jenkinsfile` | Validate `.env` → test → build image → replace container → health check (automatic rollback) → prune old images |
| `.dockerignore` | Keeps `node_modules`, build output and every `.env*` file out of the build context |

**One-time setup on the VPS**

1. Install Docker Engine and add Jenkins to the `docker` group: `sudo usermod -aG docker jenkins && sudo systemctl restart jenkins`.
2. In Jenkins, go to *Manage Jenkins → Credentials* and add a **Secret file** credential with ID `taskflow-frontend-env`. Upload the production `.env`. It must set `VITE_API_URL` to the backend origin that browsers will call, for example `http://<vps-ip>:8889`.
3. Create a **Pipeline** job using *Pipeline script from SCM*, pointing at this repository with script path `Jenkinsfile`.
4. Open port `3000` in the VPS firewall. The site is then served at `http://<vps-ip>:3000`. To change the port, edit `HOST_PORT` in the `Jenkinsfile`.
5. Add that exact frontend origin to the backend's `FRONTEND_ORIGINS`, otherwise the backend rejects browser requests.

**Things to know**

- `VITE_*` values are compiled into the JavaScript when the image is built. Editing the Jenkins credential has no effect until the job runs again.
- Every `VITE_*` value is visible to anyone who opens the site. Keep tokens and passwords in the backend `.env`.
- Each deploy keeps the 3 newest images (`docker image ls taskflow-frontend`). To roll back by hand, run the `docker container run` command from the `Jenkinsfile` with an older tag.

**Build and run locally**

```bash
docker build --secret id=frontend_env,src=.env -t taskflow-frontend .
docker run --rm -p 3000:8080 taskflow-frontend
```

## Local data and integrations

TaskFlow and Cash & Bank save records and audit history in the shared backend database. Uploaded files use protected backend file storage. On first sign-in, existing browser records are copied to the backend without overwriting existing server records, then removed from browser storage.

The Natheel Gulf Email Client stores contacts through the backend and sends text-only messages using the connected Gmail account. The signed-in user needs the Mails permission and a configured Gmail connection; attachments are not supported in this composer.

The Natheel Gulf Data Bank can export a ZIP backup containing uploaded files grouped by project and a `manifest.json` with asset metadata. Assets without a stored file reference are included in the manifest and identified as metadata-only.

For local development, configure `CLICKUP_API_TOKEN` in `Backend/.env` and restart the backend. On Vercel, configure it as a server environment variable and redeploy. Never expose the token in a `VITE_` variable or commit it. Gmail and Google Meet/Zoom account integrations require server-side OAuth configuration.
