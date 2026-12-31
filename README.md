# Industrial Knowledge Intelligence Assistant

Upload technical documents and ask questions about them. Answers are based only on your documents and cite their sources.

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** FastAPI, LangChain, ChromaDB, SQLAlchemy
- **Search embeddings:** Google Gemini (server-side key)
- **Answers:** Groq, Google Gemini, OpenAI or Anthropic (each user enters their own key)

## Features

- Accounts with secure cookie sessions; each user sees only their own documents
- PDF, DOCX, TXT, MD and CSV uploads (up to 10 files at a time, 25 MB each by default)
- Follow-up questions, numbered citations and answer regeneration
- Document deletion, which also removes the document from search
- Conversations stored in the browser, with PDF export

Scanned PDFs without a text layer are not supported.

## Run locally

Use Python 3.11 and a current Node.js LTS release.

```bash
git clone https://github.com/vedddev/Industary_brain.git
cd Industary_brain/backend
python -m venv .venv
.venv\Scripts\activate          # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env` with at least:

```env
GOOGLE_API_KEY=your-google-ai-key
```

Then start both parts, each in its own terminal:

```bash
cd backend && python app.py      # http://localhost:8000
cd frontend && npm install && npm run dev      # http://localhost:5173
```

Open http://localhost:5173, create an account, open Settings in the sidebar, choose an AI provider and enter its API key.

Without `DATABASE_URL`, development uses SQLite. See [backend/README.md](backend/README.md) for all settings, the API and production setup.

## Put it online

The `Dockerfile` builds one container with the website and the API. It keeps accounts, files and the search index in `/data`, so that folder must be a permanent disk. Run a single instance.

On [Railway](https://railway.com):

1. New project, deploy from this GitHub repository. `railway.json` holds the build settings.
2. Add a volume to the service with the mount path `/data`.
3. In Settings, Networking, generate a domain.
4. In Variables, add:

   | Variable | Value |
   | --- | --- |
   | `GOOGLE_API_KEY` | Your Google AI key |
   | `SESSION_TOKEN_SECRET` | A long random text: `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
   | `FRONTEND_ORIGIN` | `https://${{RAILWAY_PUBLIC_DOMAIN}}` |

Anyone who can open the site can create an account, and searching uses your Google key.

## Tests

```bash
cd backend && python -m pytest
cd frontend && npm test && npm run lint
```
