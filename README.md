# Chat: Real-Time Collaboration Platform

A Slack-style app: **React + Vite**, **Node/Express**, **Socket.IO**, **MongoDB**, optional **Redis**, **Docker**.

## Features
- Public channels (create your own) and one-to-one direct messages
- Real-time messaging over WebSockets
- Live presence (green dot) and typing indicators
- File sharing (up to 10 MB; images show inline)
- Message search across the channels and DMs you can access
- Unread counts per conversation, in-app toasts, browser notifications and a count in the tab title
- JWT login with bcrypt password hashing

## Requirements
- Node.js 18+
- MongoDB (local install, MongoDB Atlas, or Docker)
- Redis is **optional**. Without it, presence and cache run in memory (fine for one server).

## Run in VS Code
1. Clone the repo and go into the project folder:
   ```bash
   git clone https://github.com/Harshita301g/Real-Time-Chat-and-Collaboration-Platform.git
   cd Real-Time-Chat-and-Collaboration-Platform
   ```
2. Open the folder in VS Code and open the terminal (Ctrl + `).
3. Create your env file by copying the example:
   ```bash
   cp server/.env.example server/.env
   ```
   On Windows Command Prompt use `copy server\.env.example server\.env`.
4. Install everything: `npm run install:all`
5. Make sure MongoDB is running. Without a local install, start MongoDB and Redis with Docker: `npm run infra`
   (then set `REDIS_URL=redis://127.0.0.1:6379` in `server/.env` to turn Redis on).
6. Start the app: `npm run dev`
7. Open http://localhost:5173. Register two accounts (use a private window for the second) and chat.

## Run everything in Docker
```bash
docker compose up --build
```
Open http://localhost:8080. This starts MongoDB, Redis, the API and an nginx-served client.

## How it works
- **Sockets:** after login the browser opens a Socket.IO connection with the JWT. The server puts each socket in a room per conversation and a personal room per user.
- **Events:** `message:send` (client to server), `message:new`, `typing`, `presence`, `presence:list`, `channel:new`, `user:new` (server to clients).
- **Redis:** when `REDIS_URL` is set, the Socket.IO Redis adapter shares rooms and events between several server instances (pub/sub), presence counters live in a Redis hash, and the user list is cached for 30 seconds.
- **Unread counts:** a `Read` document stores when each user last opened each conversation. Unread = messages from others newer than that time.
- **Files:** uploaded with `POST /api/upload`, stored in `server/uploads`. Non-image files are served as downloads.

## REST API
| Method | Route | Purpose |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Get a token |
| GET | /api/auth/me | Current user |
| GET | /api/users | Other users (cached) |
| GET/POST | /api/channels | List (with unread counts) / create channel |
| POST | /api/channels/dm | Find or create a DM `{userId}` |
| GET | /api/channels/:id/messages | Last 50 messages (`?before=` to page) |
| POST | /api/channels/:id/read | Mark conversation as read |
| GET | /api/search?q= | Search messages |
| POST | /api/upload | Upload a file (field `file`) |

## Structure
```
server/src  models/ routes/ middleware/ socket.js presence.js cache.js redis.js index.js
client/src  App Auth Chat Sidebar Messages api.js styles.css
```