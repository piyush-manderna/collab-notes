# CollabNotes — Real-Time Collaborative Notes App (Google Docs Lite)

A full-stack real-time collaborative rich-text notes application built with React, Tiptap, Yjs, Hocuspocus, Express, and MySQL/TiDB. Multiple users can edit the same document simultaneously with live named cursors, role-based sharing (`owner`, `editor`, `viewer`), and snapshot-based version history.

---

## Key Features

- **Real-Time Collaborative Editing**: Powered by Yjs CRDT over WebSockets (`@hocuspocus/server` and `@hocuspocus/provider`), allowing conflict-free concurrent edits across multiple browsers.
- **Live Cursors & Online Presence**: `CollaborationCursor` displays each collaborator's caret and name in a deterministic color derived from their user ID; `PresenceBar` lists active participants in real time via Yjs Awareness.
- **Role-Based Sharing**: Owners can share notes by email as `editor` or `viewer` (read-only), update roles, or revoke access at any time. Permissions are enforced on both REST endpoints and WebSocket connections (`connection.readOnly = true` and immediate disconnect on revocation/role change).
- **Version History**: Auto-saves snapshots every 5 minutes while a note is being edited (only if content changed), supports manual **"Save version"** snapshots, provides read-only rich-text previews, and lets the owner restore any older version (automatically creating a `"Before restore"` backup first and updating all live clients).
- **Render Free-Tier Resilience**: Detects slow server cold starts (`> 3s`), shows `ServerWakingBanner`, retries transient HTTP failures automatically, and configures `HocuspocusProviderWebsocket` to keep reconnecting instead of failing.

---

## Tech Stack

- **Frontend**: React 18 (Vite), React Router v6, Axios, Tiptap (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-collaboration`, `@tiptap/extension-collaboration-cursor`), Yjs, `@hocuspocus/provider`
- **Backend**: Node.js (ESM), Express, `@hocuspocus/server`, `ws`, `yjs`, `mysql2`, `bcrypt`, `jsonwebtoken`, `dotenv`, `cors`
- **Database**: MySQL 8+ (local development) / TiDB Cloud Starter (hosted MySQL-compatible production)

---

## Project Structure

```text
collab-notes/
├── client/
│   ├── public/_redirects              # Netlify SPA fallback
│   ├── src/
│   │   ├── api/{http,auth,notes}.js   # Axios client with JWT + cold-start retry
│   │   ├── config/env.js              # Reads VITE_API_URL & VITE_WS_URL
│   │   ├── context/AuthContext.jsx    # Auth state + session restoration
│   │   ├── components/
│   │   │   ├── Editor.jsx             # Tiptap + Yjs Collaboration + CollaborationCursor
│   │   │   ├── Toolbar.jsx            # Rich-text formatting controls
│   │   │   ├── PresenceBar.jsx        # Live online collaborator avatars
│   │   │   ├── ShareModal.jsx         # Native <dialog> collaborator manager
│   │   │   ├── VersionHistory.jsx     # Snapshot list, Tiptap preview & restore
│   │   │   ├── NoteCard.jsx           # Dashboard note card (rename/delete for owner)
│   │   │   ├── ServerWakingBanner.jsx # Cold-start status banner
│   │   │   └── ProtectedRoute.jsx     # Auth guard + retry screen
│   │   ├── pages/{Login,Register,Dashboard,NoteEditor}.jsx
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── vercel.json                    # Vercel SPA rewrite
│   └── package.json
│
├── server/
│   ├── sql/schema.sql                 # MySQL & TiDB compatible schema
│   ├── src/
│   │   ├── config/{db,env}.js         # Env validation & mysql2 pool with optional TLS
│   │   ├── middleware/{auth,errorHandler}.js
│   │   ├── services/{permissions,versions}.js
│   │   ├── controllers/{auth,notes,share,versions}.controller.js
│   │   ├── routes/{auth,notes,share,versions,health}.routes.js
│   │   ├── collab/hocuspocus.js       # WebSocket auth, readOnly, DB load/store, auto-snapshots
│   │   └── index.js                   # Single HTTP server: Express + ws upgrade on /collaboration
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Architecture Overview

1. **Single-Port HTTP + WebSocket Server (`server/src/index.js`)**
   - Cloud hosts like Render expose a single `PORT` per web service.
   - Instead of starting two servers on two ports, `index.js` creates one `http.Server` for Express, attaches a `ws` `WebSocketServer({ noServer: true })`, listens for the HTTP `upgrade` event on `/collaboration`, and passes each upgraded socket to `hocuspocus.handleConnection(ws, request)`.
   - The server binds to `0.0.0.0` so external container traffic can reach it.

2. **CRDT Collaboration & Persistence (`server/src/collab/hocuspocus.js`)**
   - Each note corresponds to one Hocuspocus document named by its numeric `note.id`.
   - `onLoadDocument` fetches `notes.ydoc_state` (`LONGBLOB`) from MySQL/TiDB and hydrates the in-memory `Y.Doc` via `Y.applyUpdate`.
   - `onStoreDocument` is debounced (`2000ms` delay, `10000ms` maxWait) and encodes the full `Y.Doc` state with `Y.encodeStateAsUpdate` back into `notes.ydoc_state`.
   - `StarterKit` on the client disables its built-in `history` extension (`history: false`) so Yjs `Collaboration` manages conflict-free collaborative undo/redo.

3. **Server-Side Authorization (`server/src/services/permissions.js`)**
   - `getRole(userId, noteId)` returns `'owner'`, `'editor'`, `'viewer'`, or `null`.
   - **REST**: Every notes, sharing, and versions route verifies the JWT (`requireAuth`) and enforces role rules (`requireNoteAccess`).
   - **WebSockets**: Hocuspocus `onAuthenticate` verifies the JWT sent by `HocuspocusProvider`, checks `getRole`, rejects unauthorized connections, and sets `connection.readOnly = true` for viewers so write updates are dropped at the server even if someone tampers with client code.
   - When an owner updates or revokes a collaborator's role, `disconnectNoteUser` closes their active socket (`4003`) so `onAuthenticate` re-runs immediately.

4. **Version History & Live Restore (`server/src/services/versions.js`)**
   - `onChange` schedules a 5-minute timer per active note. When it fires, `createSnapshot` compares the current `Y.XmlFragment('default').toString()` signature against the latest saved version and inserts a `note_versions` row only if content changed.
   - Restoring an older version first creates a `"Before restore"` snapshot of the current document, then replaces the `default` `Y.XmlFragment` nodes inside `liveDoc.transact(..., 'restore')`. Mutating the live `Y.Doc` generates fresh Yjs operations that immediately sync to every connected browser.

---

## Local Setup

### Prerequisites
- Node.js 18+ (tested with Node 24)
- MySQL 8+ running locally

### 1. Create the Database & Tables
```sql
CREATE DATABASE collab_notes;
```
Run the schema file against `collab_notes`:
```bash
mysql -u root -p collab_notes < collab-notes/server/sql/schema.sql
```

### 2. Configure & Start the Backend
```bash
cd collab-notes/server
cp .env.example .env
# Edit .env and set DB_USER, DB_PASSWORD, JWT_SECRET (keep DB_SSL=false locally)
npm install
npm run dev
```
Verify health endpoint: `http://localhost:4000/health` returns `{"status":"ok"}`.

### 3. Configure & Start the Frontend
```bash
cd collab-notes/client
cp .env.example .env
# Verify .env has:
# VITE_API_URL=http://localhost:4000
# VITE_WS_URL=ws://localhost:4000/collaboration
npm install
npm run dev
```
Open `http://localhost:5173`.

### REST API Summary
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Health probe (`{ status: "ok" }`) |
| `POST` | `/api/auth/register` | Public | Register user, returns JWT |
| `POST` | `/api/auth/login` | Public | Login user, returns JWT |
| `GET` | `/api/auth/me` | Auth | Current user profile |
| `GET` | `/api/notes` | Auth | List owned & shared notes |
| `POST` | `/api/notes` | Auth | Create a new note |
| `GET` | `/api/notes/:id` | Any role | Fetch note metadata + user's role |
| `PATCH` | `/api/notes/:id` | Owner | Rename note |
| `DELETE` | `/api/notes/:id` | Owner | Delete note |
| `GET` | `/api/notes/:id/share` | Owner | List collaborators |
| `POST` | `/api/notes/:id/share` | Owner | Share note by email (`viewer`/`editor`) |
| `PATCH` | `/api/notes/:id/share/:userId` | Owner | Update collaborator role |
| `DELETE` | `/api/notes/:id/share/:userId` | Owner | Revoke collaborator access |
| `GET` | `/api/notes/:id/versions` | Owner / Editor | List saved snapshots |
| `POST` | `/api/notes/:id/versions` | Owner / Editor | Create manual snapshot |
| `GET` | `/api/notes/:id/versions/:versionId` | Owner / Editor | Get snapshot state for preview |
| `POST` | `/api/notes/:id/versions/:versionId/restore` | Owner | Backup current state & restore version |

---

## Deployment

Deploy in this exact order so each service receives the connection details of the previous one, ending with the CORS update on Render:
1. **Database on TiDB Cloud Starter**
2. **Backend on Render**
3. **Frontend on Vercel**
4. **Update `CLIENT_URL` on Render (CORS fix)**

### Step 1: Database on TiDB Cloud Starter
1. Sign up / log in at [TiDB Cloud](https://tidbcloud.com/).
2. Click **Create Cluster** → choose **Starter** (free serverless tier) → pick a cloud region close to your Render region (e.g., AWS `us-east-1` / Oregon) → click **Create**.
3. Wait ~30 seconds for the cluster to initialize, then click **Connect** on your cluster overview:
   - Click **Generate Password** (copy and save the password immediately).
   - Note down the connection parameters:
     - **Host**: e.g. `gateway01.<region>.prod.aws.tidbcloud.com`
     - **Port**: `4000`
     - **User**: e.g. `<prefix>.root`
     - **Password**: the generated password
4. Create the database and run `server/sql/schema.sql`:
   - In TiDB Cloud Console, open **SQL Editor** (or connect via `mysql --host <host> --port 4000 --user <user> --password --ssl-mode=VERIFY_IDENTITY`).
   - Run:
     ```sql
     CREATE DATABASE IF NOT EXISTS collab_notes;
     USE collab_notes;
     ```
   - Paste and execute the entire contents of `collab-notes/server/sql/schema.sql`.
   - Confirm all 4 tables exist with `SHOW TABLES;`.
5. **Verify `LONGBLOB` saves and loads on TiDB Cloud Starter**:
   - In the TiDB SQL Editor, insert a temporary test user and test binary note row, verify the binary byte length reads back accurately, and clean up:
     ```sql
     INSERT INTO users (name, email, password_hash)
     VALUES ('Blob Test', 'blobtest@example.com', 'placeholder');

     SET @uid = LAST_INSERT_ID();

     INSERT INTO notes (owner_id, title, ydoc_state)
     VALUES (@uid, 'Blob Check', UNHEX('010203AABBCC'));

     SELECT id, title, OCTET_LENGTH(ydoc_state) AS byte_len, HEX(ydoc_state) AS hex_val
     FROM notes
     WHERE owner_id = @uid;
     -- Expected: byte_len = 6, hex_val = '010203AABBCC'

     DELETE FROM users WHERE id = @uid;
     ```
   - Once the backend and frontend are deployed in Steps 2–4, also verify end-to-end: create a note in the UI, type a few lines, wait ~3 seconds, refresh the page, and confirm `SELECT id, title, OCTET_LENGTH(ydoc_state) FROM notes;` shows a non-zero `LONGBLOB` size in TiDB.

### Step 2: Backend Server on Render (Free Tier)
1. Push your `collab-notes` repository to GitHub (make sure `.env` files are ignored and NOT committed).
2. Log in to [Render](https://render.com/) → click **New +** → **Web Service**.
3. Connect your GitHub repository and configure:
   - **Name**: e.g. `collab-notes-api`
   - **Root Directory**: `server`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node src/index.js`
   - **Instance Type**: `Free`
4. Under **Advanced** (or **Environment Variables**), set:
   - `DB_HOST`: `<your TiDB Host>`
   - `DB_PORT`: `4000`
   - `DB_USER`: `<your TiDB User>`
   - `DB_PASSWORD`: `<your TiDB Password>`
   - `DB_NAME`: `collab_notes`
   - `DB_SSL`: `true`
   - `JWT_SECRET`: `<a long random secret, e.g. 64 hex chars>`
   - `CLIENT_URL`: `http://localhost:5173` *(temporary placeholder; you will update this in Step 4 after Vercel deploys)*
   *(Do not hardcode `PORT`; Render injects `PORT` automatically.)*
5. Set **Health Check Path** to `/health`, then click **Create Web Service**.
6. Wait for the deploy to finish and verify `https://<your-render-app>.onrender.com/health` returns `{"status":"ok"}`.

### Step 3: Frontend Client on Vercel
1. Log in to [Vercel](https://vercel.com/) → click **Add New...** → **Project** → import your GitHub repository.
2. Configure the project:
   - **Root Directory**: click **Edit** and select `client`
   - **Framework Preset**: `Vite` (Build Command `npm run build`, Output Directory `dist`)
3. Expand **Environment Variables** and add:
   - `VITE_API_URL`: `https://<your-render-app>.onrender.com` *(no trailing slash)*
   - `VITE_WS_URL`: `wss://<your-render-app>.onrender.com/collaboration` *(note `wss://` for TLS)*
4. Click **Deploy**.
5. Once deployed, copy your production domain from Vercel (e.g. `https://collab-notes-xyz.vercel.app`).
6. Test refreshing `/notes/1` or `/login` directly in the browser to confirm `client/vercel.json` SPA rewrites work.

### Step 4: Fix CORS by Setting `CLIENT_URL` on Render
1. Open your Render Web Service → go to **Environment**.
2. Edit `CLIENT_URL` to your exact Vercel URL (no trailing slash):
   ```text
   https://collab-notes-xyz.vercel.app
   ```
   *(If you also want Vercel preview URLs or local dev to connect, pass a comma-separated list: `https://collab-notes-xyz.vercel.app,https://collab-notes-git-main-xyz.vercel.app,http://localhost:5173`.)*
3. Click **Save, rebuild, and deploy** (or **Manual Deploy** → **Deploy latest commit**).
4. Once Render finishes restarting, open your Vercel URL, register two accounts, and test real-time editing, cursors, sharing, and version history.

---

## Likely Interview Questions & Answers

1. **Why did you use Yjs (a CRDT) instead of Operational Transformation (OT) or simple last-write-wins?**
   - Last-write-wins overwrites concurrent keystrokes when two users edit at the same time. OT requires a central server to transform every operation's character offsets sequentially, which is complex to keep bug-free across reconnects. Yjs is a Conflict-free Replicated Data Type (CRDT) where every character/node has a unique logical ID; updates are commutative and idempotent, so edits made concurrently—or even offline while Render wakes up—merge deterministically without conflicts.

2. **How do Express REST routes and Hocuspocus WebSockets run on the same port?**
   - In `server/src/index.js`, we create a single Node `http.Server` wrapping the Express app (`http.createServer(app)`). We initialize `ws` with `new WebSocketServer({ noServer: true })` and attach a listener to the HTTP server's `'upgrade'` event. When a request hits `/collaboration`, `wss.handleUpgrade` completes the WebSocket handshake and hands the socket to `hocuspocus.handleConnection(ws, request)`. This is essential on Render's free tier, which only exposes one port per service.

3. **How do you enforce viewer read-only permissions securely?**
   - Hiding toolbar buttons or setting `editor.setEditable(false)` in React is only a UX convenience—a user could still send WebSocket frames or API calls manually. Real enforcement happens on the backend: `services/permissions.js` resolves the user's role from `notes` and `note_access`. Every REST controller checks `requireNoteAccess`, and Hocuspocus `onAuthenticate` verifies the JWT, checks `getRole`, rejects unauthorized users, and sets `connection.readOnly = true` for viewers so Hocuspocus ignores any document mutations they attempt to send. Additionally, changing or revoking a collaborator's role calls `disconnectNoteUser` so their active socket immediately re-authenticates.

4. **Why does version restore replace `Y.XmlFragment` nodes instead of calling `Y.applyUpdate(liveDoc, oldSnapshot)`?**
   - Yjs is monotonic: deletions create tombstones so deleted items cannot be resurrected simply by re-applying an older state update (`Y.applyUpdate` treats old operations as already seen and deleted). Instead, `restoreSnapshot` loads the target snapshot into a temporary `Y.Doc`, takes a `"Before restore"` backup first, and inside `liveDoc.transact(..., 'restore')` clears `liveDoc.getXmlFragment('default')` and inserts cloned nodes from the snapshot. Because those insertions have fresh Yjs operation IDs, Hocuspocus immediately broadcasts the restored document to every connected client.

5. **Why did you disable `StarterKit`'s `history` extension in Tiptap?**
   - `@tiptap/extension-collaboration` ships with Yjs's collaborative undo/redo plugin (`yUndoPlugin`), which tracks only the current user's operations in the shared `Y.Doc` so pressing Ctrl+Z undoes your own edits without erasing someone else's work. Leaving StarterKit's local `history` enabled would conflict with Yjs's undo manager and break collaborative undo/redo.

6. **How did you handle Render free-tier cold starts?**
   - Render's free tier spins down after inactivity and takes up to ~60 seconds to wake. In `client/src/api/http.js`, any Axios request waiting over 3 seconds activates `ServerWakingBanner`, and transient network errors or `502`/`503`/`504` responses trigger up to 4 automatic retries with incremental backoff. For real-time editing, `NoteEditor.jsx` configures `HocuspocusProviderWebsocket` with `maxAttempts: 0`, `timeout: 0`, and capped 8-second backoff (`maxDelay: 8000`) so the WebSocket keeps retrying smoothly until the server wakes.

7. **Why is `ydoc_state` stored as `LONGBLOB` in MySQL/TiDB instead of plain HTML or JSON?**
   - Storing HTML/JSON loses Yjs CRDT metadata (client clocks, tombstones, causal history), which would break conflict-free merging when clients reconnect with local state vectors. Saving `Y.encodeStateAsUpdate(doc)` into a `LONGBLOB` preserves the exact binary CRDT state—up to 4 GB in MySQL (and supported in TiDB)—and `onStoreDocument` debounces writes (`2s`–`10s`) so rapid typing batches into minimal DB writes.

8. **Why are `vercel.json` and `public/_redirects` needed, and how does CORS work with `CLIENT_URL`?**
   - React Router handles routes like `/notes/12` in the browser, so a direct page refresh asks the static host (Vercel or Netlify) for `/notes/12`, which would 404 without SPA rewrites to `/index.html`. On the backend, `server/src/index.js` parses `CLIENT_URL` as a comma-separated whitelist so production and preview Vercel origins are allowed with credentials while unknown browser origins receive a `403` CORS error.
