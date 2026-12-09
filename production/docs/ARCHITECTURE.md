# Chatrix architecture

Chatrix is organized around two deployment profiles:

- **Local:** the app in `local/` runs on the user's machine and can connect to Ollama models installed on the Chatrix host, or to user-provided Groq and OpenRouter keys.
- **Production:** `production/` contains the cloud chat configuration. The public Next.js homepage explains the service and points to the hosted chat through `CHATRIX_PLATFORM_URL`. The cloud chat uses an operator-managed model key and optional user-owned provider keys; it does not expose Ollama.

Copy the production configuration to `local/librechat.yaml` for the hosted server. Keep the local profile at `local/deployments/local/librechat.yaml` for the local edition. Setup steps are in the root README and `production/README.md`.

## Runtime services

| Service | Purpose | Production | Local |
| --- | --- | --- | --- |
| Next.js site | Public homepage and edition guidance | Browser-accessible entry | Optional local preview |
| Chat API and client | Model routing, chat, files, and MCP | Hosted chat service | App in `local/`, default port 3080 |
| MongoDB | Chat history, identity, and saved provider keys | Hosted database | Local database, default port 27018 |
| Ollama | Local inference and model discovery | Not configured | Optional; reachable from the local chat server |
| RAG API/vector store | Indexed retrieval and document citations | Separate deployment required | Separate deployment required |

Provider keys entered by a workspace user are encrypted by the chat service and can be changed in Settings → Data → Provider API Keys. The hosted Chatrix model credential belongs to the service operator and must stay in the private deployment environment.

Supported file text can be extracted and included in a chat. Indexed retrieval and citations require the RAG API and vector store to be deployed and configured.

Local credentials are development-only. No-login mode is intended for a loopback-only instance, not a public network. Third-party source license and copyright notices remain in `local/` as required by their licenses.
