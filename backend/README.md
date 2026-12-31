# Backend

FastAPI service for accounts, document ingestion, search and question answering.

```powershell
python -m pip install -r requirements.txt
python app.py        # http://localhost:8000, or set PORT
python -m pytest
```

## Settings

Set these in `backend/.env`; `.env.example` is a template.

| Variable | Purpose |
| --- | --- |
| `GOOGLE_API_KEY` | Required. Embeds documents and questions for search |
| `DATABASE_URL` | PostgreSQL URL. Required in production; development falls back to SQLite |
| `SESSION_TOKEN_SECRET` | At least 32 random characters. Required in production; if unset in development, users are signed out on each restart |
| `FRONTEND_ORIGIN` | Exact frontend origin. Required in production |
| `APP_ENV` | Set to `production` for secure cookies, origin checks and no API docs |
| `SESSION_COOKIE_SAMESITE` | `Lax` by default. Use `None` when frontend and backend are on different sites, such as Vercel and Render |
| `TRUST_PROXY` | Set to `true` behind a reverse proxy, otherwise all visitors share one login rate limit |
| `MAX_UPLOAD_MB`, `MAX_FILES` | Upload limits (25 and 10) |
| `GROQ_MODEL`, `GEMINI_MODEL`, `OPENAI_MODEL`, `ANTHROPIC_MODEL` | Override the default answer models |
| `FRONTEND_DIR` | Folder of the built website. When set, this server gives out the website and puts the API under `/api` |
| `UPLOAD_DIR`, `VECTORSTORE_DIR` | Where files and the search index are kept |

The upload folder, the search index and a SQLite database must be on persistent storage in production.

## API

All routes except `/`, `/health`, registration and login need the session cookie. Every `POST` and `DELETE` made with a session also needs the `csrf_token` returned by register, login or `/auth/me`, sent as `X-CSRF-Token`.

| Route | Purpose |
| --- | --- |
| `POST /auth/register`, `POST /auth/login` | JSON `email` and `password` |
| `GET /auth/me`, `GET /auth/sessions` | Current user; active sessions |
| `POST /auth/logout`, `POST /auth/logout-all` | End this session, or all of them |
| `POST /auth/change-password` | JSON `current_password` and `new_password` |
| `POST /upload` | Multipart `files` |
| `GET /documents` | The user's documents |
| `DELETE /documents/{id}` | Delete a document, its search data and its file |
| `POST /chat` | JSON `question`, `provider`, `api_key` and optional `history` |
| `GET /health` | Service and database status |

Passwords are 12–128 characters with upper-case, lower-case, number and symbol characters.

New tables and nullable columns are added at startup. Any other schema change needs a migration tool such as Alembic.
