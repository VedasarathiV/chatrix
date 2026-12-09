# Chatrix local edition

Start the local chatbot directly in chat. It runs on your computer, stores conversations and saved memories in MongoDB, and can connect to Ollama, Groq, or OpenRouter. This edition has no marketing homepage or required account. The guest workspace is limited to `127.0.0.1` and uses a normal user role.

## Start

Requirements: Node.js 20+, npm dependencies already installed in this folder, and MongoDB Database Tools/`mongod`. The launcher starts MongoDB against the existing `data-node/` directory when the configured local database is not already running. It keeps MongoDB running after you stop the chat so data remains available.

```sh
cd local
./start-local.sh
```

The launcher starts the API at `http://127.0.0.1:3080`, the chat at `http://127.0.0.1:3090`, then opens `/c/new`. The first visit lets you connect Ollama or add your own Groq/OpenRouter key. Keys are saved to this local MongoDB account and can be changed from the provider key settings. No provider key is committed in this project.

Set `MONGO_URI` in `.env` if your MongoDB uses another local port or an external managed database. For a remote database, start it separately before running the launcher. Chat history, saved memories, user keys, and app data persist in the configured database; keep its data directory and credential encryption values when backing up or moving the installation.

## Models and capabilities

- **Ollama**: run Ollama on the same computer as the Chatrix API and download at least one model (for example `ollama pull llama3.2`). Chatrix checks the installed models and only offers detected models. Ollama is optional; it is not currently installed or running in this workspace.
- **Groq / OpenRouter**: provide a user-owned API key in the initial connection screen. Provider availability, model access, rate limits, and billing are controlled by the provider.
- **File uploads**: supported documents can be extracted and included in the selected model's context. File text fallback and citations are enabled in the local profile. Very large files are limited by configured token/context caps.
- **Persistent memory**: chat history and saved memories live in MongoDB. Manual memory/personalization is enabled. This does not automatically turn every conversation into a saved memory.
- **MCP**: users may configure local MCP connections in the chat settings. Only connect servers you trust; tools can take actions in the services they expose.
- **Skills**: the 280 bundled skill definitions are loaded from `skill/` and browsing/using skills is enabled in the local profile. The agent builder and marketplace remain disabled, so these skills do not independently execute tools or grant access to services.
- **Advanced RAG**: regular document extraction works without the vector service. Indexed retrieval needs the optional `rag.yml` PostgreSQL/RAG containers and an embedding provider. Start that stack only after setting unique database credentials and the RAG environment values; never deploy its sample database password publicly.

## Data and troubleshooting

- MongoDB files are stored in `data-node/`; logs are in `logs/`.
- Press Ctrl+C in the launcher terminal to stop the API and chat client. MongoDB remains running intentionally.
- If a port is busy, change `PORT`/`DOMAIN_CLIENT`/`DOMAIN_SERVER` consistently in `.env` and the launcher before starting again.
- If startup fails, inspect `logs/chatrix-api.log`, `logs/chatrix-web.log`, and `logs/mongodb.log`.
- The local app binds to loopback only. Do not expose its guest-login endpoint to a public network.

The upstream MIT license and required notices remain in `LICENSE`.
