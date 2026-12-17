# Render Free: first superuser (no Shell)

Owner login requires a Django **superuser**. On Render Free, use a one-time bootstrap via environment variables and the release phase—not a public API and not hardcoded credentials.

## Environment variables (temporary)

Set in the Render service **Environment** tab only until the first successful deploy:

| Variable | Example | Notes |
|----------|---------|--------|
| `BOOTSTRAP_SUPERUSER_USERNAME` | `owner` | Must be unique in the database |
| `BOOTSTRAP_SUPERUSER_EMAIL` | `you@example.com` | Valid email for `User` |
| `BOOTSTRAP_SUPERUSER_PASSWORD` | (strong secret) | Never commit or log |

Bootstrap runs only when `DEBUG=False` and all three variables are set.

## Release Command (recommended)

Do **not** put bootstrap in the Start Command unless you must. Prefer Render **Release Command** so it runs once per deploy before new instances serve traffic:

```bash
python manage.py migrate && python manage.py ensure_bootstrap_superuser
```

Adjust `python` path if your build uses a virtualenv (e.g. `../venv/bin/python` from `backend/`).

Leave the **Start Command** as gunicorn only, for example:

```bash
gunicorn core.wsgi:application
```

(Run from the `backend` directory, or set `working directory` accordingly.)

## After first successful deploy

1. Open service **Logs** and confirm either:
   - `Created bootstrap superuser '…'`, or
   - `Bootstrap superuser '…' already exists; skipped.`
2. Log in to the dashboard with the username and password you set.
3. **Delete** `BOOTSTRAP_SUPERUSER_USERNAME`, `BOOTSTRAP_SUPERUSER_EMAIL`, and `BOOTSTRAP_SUPERUSER_PASSWORD` from Render Environment.
4. Redeploy. The command no-ops when variables are absent.

The command removes bootstrap values from the **process** environment after a successful create or skip. Removing them in the Render UI prevents later deploys from keeping secrets configured.

## Local development

With `DEBUG=True` (default in local `.env`), `ensure_bootstrap_superuser` does nothing even if bootstrap env vars are set. Use `python manage.py createsuperuser` locally instead.

## Security

- No passwords in application logs on success paths.
- Existing users are never updated; a duplicate username only skips creation.
- Do not add bootstrap variables to git, frontend, or public endpoints.