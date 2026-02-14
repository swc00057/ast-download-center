# AST Download Center

A web application for managing and sharing files on a NAS (Synology, etc.) or Linux server through a web browser.

## Features

- **File Browsing** — Folder tree navigation, file listing with sort by name/size/date
- **Upload & Download** — Drag & drop upload, single/multi-file download, ZIP download
- **File Management** — Rename, create folder, copy/move, delete
- **Share Links** — Short URL generation for external sharing with expiration and download limits
- **Trash** — Deleted files kept for 30 days with restore/permanent delete
- **User Management** — 3-tier permission system (Admin / User / Guest), per-folder access control
- **Themes** — Dark / Light / System mode
- **Search** — Real-time filename search

## Tech Stack

- Next.js 16 (App Router, standalone output)
- React 19 / TypeScript 5
- Tailwind CSS v4 / Shadcn UI
- JSON file-based storage (no external database required)
- Docker support

---

## Usage

### Login

Open `http://your-server:3000` in a browser to see the login screen.

![Login](screenshots/08-login.png)

- Enter the **Username** and **Password** created by the admin, then click **Sign In**.
- The initial admin account is configured via environment variables (default: `admin` / `admin`).

### Main Screen (File Explorer)

After login, the main file explorer is displayed.

![Main Screen - Dark Mode](screenshots/01-main-dark.png)

| Area | Description |
|------|-------------|
| **Header** | App title, search bar, file/folder stats, user management / password change / theme toggle / logout buttons |
| **Left Sidebar** | Folder tree, Trash shortcut |
| **Main Area** | Breadcrumb path, New Folder button, file/folder list table |
| **Bottom Right** | Upload button (floating) |

#### Light Mode

Click the theme button in the header to cycle through Dark → Light → System.

![Main Screen - Light Mode](screenshots/04-main-light.png)

### File Operations (Right-Click Context Menu)

Right-click a file or folder to open the context menu.

![Context Menu](screenshots/02-context-menu.png)

| Menu Item | Description | Permission |
|-----------|-------------|------------|
| **Download** | Download the file | All users |
| **Preview** | Preview image/text files | All users |
| **Copy Internal Link** | Copy internal download URL | All users |
| **Copy External Link** | Generate external share short URL (with expiration options) | All users |
| **Copy / Cut** | Copy/move files (paste in another folder) | Admin, User, Guest* |
| **Rename** | Rename file/folder | Admin, User, Guest* |
| **Delete** | Move to trash (auto-deleted after 30 days) | Admin, User, Guest* |

*\* Guest can only use these features within folders permitted by an Admin.*

### Share Link Creation

Select **Copy External Link** from the context menu to open the share link dialog.

![Share Dialog](screenshots/03-share-dialog.png)

- **Expires after** — Set link expiration (Unlimited / 1 day / 7 days / 30 days / 90 days)
- **Max downloads** — Limit download count (empty = unlimited)
- **Create & Copy Link** — Creates the link and copies it automatically
- Generated links are in the format `http://your-server:3000/s/abc123` and accessible without login.

### Multi-Select Operations

Select multiple files using checkboxes to reveal the **selection toolbar** at the bottom.

![Selection Bar](screenshots/07-selection-bar.png)

| Button | Function |
|--------|----------|
| **Copy** | Copy selected files (paste in another folder) |
| **Cut** | Move selected files (paste in another folder) |
| **ZIP Download** | Download selected files as a ZIP archive |
| **Delete** | Delete all selected files (move to trash) |

### Trash

Click **Trash** in the left sidebar to open the trash view.

![Trash](screenshots/06-trash-empty.png)

- Deleted files/folders are **kept for 30 days**.
- Each item can be **Restored** or **Permanently Deleted**.
- Use the **Empty Trash** button to permanently delete all items.
- Items are automatically purged after 30 days.

### File Upload

- Click the **upload button** (+ icon) at the bottom right to select files.
- Upload progress is displayed in real time.
- Large files are uploaded via streaming with no memory overhead.

### Search

- Type a filename in the **search bar** in the header to search the current folder and subfolders in real time.
- Search is case-insensitive.

---

## User Management & Permissions

### Permission Model

| Role | Browse Files | Download | Upload | Edit/Delete | Share Links | User Management |
|------|-------------|----------|--------|-------------|-------------|-----------------|
| **Admin** | All | Yes | Yes | Yes | Yes | Yes (create/delete/change roles) |
| **User** | All | Yes | Yes | Yes | Yes | No |
| **Guest** | Permitted folders only | Yes | Yes | Yes | Yes | No |

### User Management Panel (Admin Only)

Click the user icon button in the header to open the **User Management** panel.

![User Management](screenshots/05-user-management.png)

#### Features

- **Create User** — Enter Username, Password, Role (Admin/User/Guest) and create
- **Change Role** — Select a new role from the dropdown
- **Delete User** — Click the X button to delete (cannot delete yourself)
- **Guest Permissions** — Click the folder icon next to a Guest user to configure accessible directories

#### Guest Accounts

Guest accounts can only access **specific folders designated by an Admin**. Within permitted folders, guests can download, upload, edit, and delete files. However, **Trash access is not available** for guests. Use guest accounts for external collaborators or project-specific restricted access.

---

## Build & Deploy Guide

### Prerequisites

#### Build Machine (the PC/server running deploy.sh)

| Requirement | Version | Needed For | Notes |
|-------------|---------|------------|-------|
| **Git** | Latest | All modes | Clone source code |
| **Node.js** | 22+ | local, remote | Includes npm (for standalone build) |
| **Docker** | 24+ | local-docker, remote-docker | Image building |
| **SSH Client** | - | remote, remote-docker | `ssh`, `scp` commands (included in most OSes) |

#### Remote Server (deployment target NAS/server)

*Not required for `local` and `local-docker` modes.*

| Requirement | Version | Needed For | Notes |
|-------------|---------|------------|-------|
| **SSH Server (sshd)** | - | remote, remote-docker | Must be accessible from build machine |
| **Node.js** | 22+ | remote | For running the standalone server |
| **Docker** | 24+ | remote-docker | For running containers |
| **Docker Compose** | v2+ | remote-docker | `docker compose` subcommand style |

> **SSH Access Setup**
>
> Remote deployment (`remote`, `remote-docker`) requires **SSH/SCP access** from the build machine to the remote server.
>
> - **Password auth**: Requires password input each time (SSH is invoked multiple times during deploy)
> - **Key-based auth (recommended)**: Run `ssh-copy-id user@server` for passwordless deployment
>
> Test connection: `ssh -p 22 user@192.168.1.100 "echo OK"`

#### Requirements Summary by Mode

| Mode | Build Machine | Remote Server | Network |
|------|--------------|---------------|---------|
| `local` | Node.js, Git | - | - |
| `local-docker` | Docker, Git | - | - |
| `remote` | Node.js, Git, SSH | Node.js, SSH server | SSH (port 22) |
| `remote-docker` | Docker, Git, SSH | Docker, SSH server | SSH (port 22) |

### Getting the Source Code

```bash
git clone <repository-url> download-center
cd download-center
npm install
```

### Environment Variables

Create the config file with `cp .env.example .env`, then edit it for your deployment mode.

Different variables are required depending on the deployment mode. See the tables below for each mode's requirements.

- **●** Required — **○** Optional — **—** Not used in this mode

#### App & Docker Variables

| Variable | local | local-docker | remote | remote-docker | Description | Default |
|----------|-------|-------------|--------|---------------|-------------|---------|
| `FILES_ROOT` | ● | — | ● | — | File service root directory. In Docker, `FILES_VOLUME` is used instead | — |
| `APP_DIR_NAME` | ○ | ○ | ○ | ○ | App directory name (excluded from file listings) | `download-center` |
| `ADMIN_USERNAME` | ○ | ○ | ○ | ○ | Initial admin username | `admin` |
| `ADMIN_PASSWORD` | ○ | ○ | ○ | ○ | Initial admin password (change in production!) | `admin` |
| `DATA_DIR` | ○ | — | ○ | — | Data storage directory. In Docker, `DATA_VOLUME` is used instead | `./data` |
| `PORT` | ○ | — | ○ | — | Server port. In Docker, `DC_PORT` is used instead | `3000` |
| `ENABLE_TUNNEL` | ○ | ○ | ○ | ○ | Cloudflare Tunnel. Required for external share links | `true` |
| `DATA_VOLUME` | — | ● | — | ● | Host app data directory → container `/data` | — |
| `FILES_VOLUME` | — | ● | — | ● | Host file root directory → container `/files` | — |
| `DC_PORT` | — | ○ | — | ○ | External port (host port) | `3000` |
| `IMAGE_NAME` | — | ○ | — | ○ | Docker image name | `download-center:latest` |

#### Deploy Variables (deploy.sh)

| Variable | local | local-docker | remote | remote-docker | Description | Default |
|----------|-------|-------------|--------|---------------|-------------|---------|
| `DEPLOY_HOST` | — | — | ● | ● | SSH target (`user@host`) | — |
| `DEPLOY_PORT` | — | — | ○ | ○ | SSH port | `22` |
| `DEPLOY_DIR` | — | — | ● | — | Remote app installation directory | — |
| `DOCKER_DIR` | — | — | — | ● | Remote Docker directory | — |
| `REMOTE_COMPOSE` | — | — | — | ○ | Existing compose file path (if set, skips download-center.yml transfer) | — |
| `REMOTE_DOCKER` | — | — | — | ○ | Remote Docker binary path | `/usr/local/bin/docker` |

### Deployment Methods

> **Docker deployment is recommended.**
>
> Using `local-docker` or `remote-docker` lets you run without installing Node.js — just Docker. It eliminates environment differences and makes updates and rollbacks easy. Standalone mode (`local`, `remote`) is only recommended when Docker is unavailable.

Use the `deploy.sh` script for 4 deployment methods.

> **`.env` Configuration File**
>
> Create with `cp .env.example .env`. A single `.env` file is read by both `download-center.yml` and `deploy.sh`.
>
> | Section | Purpose | Read By | Key Variables |
> |---------|---------|---------|---------------|
> | App common | App runtime env | App (Node.js) | FILES_ROOT, ADMIN_USERNAME, ADMIN_PASSWORD |
> | Docker-specific | Container volumes/ports | `download-center.yml` | DATA_VOLUME, FILES_VOLUME, DC_PORT |
> | Deploy target | Remote server info | `deploy.sh` | DEPLOY_HOST, DEPLOY_DIR, DOCKER_DIR, REMOTE_COMPOSE |
>
> Required settings by mode:
>
> | Mode | App Common | Docker-Specific | Deploy Settings |
> |------|-----------|----------------|-----------------|
> | `local` | FILES_ROOT | - | - |
> | `local-docker` | - | DATA_VOLUME, FILES_VOLUME | - |
> | `remote` | FILES_ROOT | - | DEPLOY_HOST, DEPLOY_DIR |
> | `remote-docker` | - | DATA_VOLUME, FILES_VOLUME | DEPLOY_HOST, DOCKER_DIR (+ REMOTE_COMPOSE) |

#### Method 1: Local Deployment (Node.js)

```bash
# Build Next.js standalone and display run instructions
./deploy.sh local

# After build, start the server
FILES_ROOT=/path/to/files node .next/standalone/server.js
```

#### Method 2: Local Docker Deployment

```bash
# Create .env file (required)
cat > .env << EOF
DATA_VOLUME=./data
FILES_VOLUME=/path/to/files
EOF

# Build Docker image + start container
./deploy.sh local-docker

# Access: http://localhost:3000
```

#### Method 3: Remote Server Deployment (Node.js)

```bash
# .env setup
cat > .env << EOF
# App common
FILES_ROOT=/srv/files
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your-secure-password

# Deploy settings
DEPLOY_HOST=user@192.168.1.100
DEPLOY_DIR=/opt/download-center
EOF

# Standalone build → tar → SCP transfer → remote server restart
./deploy.sh remote
```

> `deploy.sh remote` automatically:
> - Creates the `DEPLOY_DIR` directory on the remote server
> - Transfers `.env` to the remote server (existing file backed up as `.env_bak`)
> - Detects process manager (systemd/PM2/download-center.sh) and restarts, or starts directly

#### Method 4: Remote Docker Deployment

```bash
# .env setup (includes both Docker + deploy variables)
cat > .env << EOF
# Docker-specific
DATA_VOLUME=/opt/download-center/data
FILES_VOLUME=/srv/files
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your-secure-password

# Deploy settings
DEPLOY_HOST=user@192.168.1.100
DOCKER_DIR=/opt/docker
# (Optional) If merged into existing docker-compose.yml:
# REMOTE_COMPOSE=/opt/docker/docker-compose.yml
EOF

# Docker image build → save → transfer → load → container restart
# Automatically sends download-center.yml + download-center.env to remote (existing files backed up as _bak)
./deploy.sh remote-docker
```

> `deploy.sh remote-docker` automatically:
> - Creates the `DOCKER_DIR` directory on the remote server
> - Transfers `download-center.yml` and `download-center.env` to the remote server (existing files backed up as `_bak`)
> - Loads the Docker image and restarts the container
>
> **REMOTE_COMPOSE option:** If the remote server already has a `docker-compose.yml` with the download-center service merged in, set `REMOTE_COMPOSE` to restart the container using that file. In this case, `download-center.yml` transfer is skipped and only `download-center.env` is sent.

### Docker Compose Configuration

The Compose file is named `download-center.yml` to avoid conflicts with existing `docker-compose.yml` on the remote server.

```yaml
services:
  download-center:
    image: ${IMAGE_NAME:-download-center:latest}
    container_name: download-center
    restart: unless-stopped
    ports:
      - "${DC_PORT:-3000}:3000"
    volumes:
      - ${DATA_VOLUME}:/data          # App data (users, sessions, DB)
      - ${FILES_VOLUME}:/files        # File root directory to serve
    environment:
      - PORT=3000
      - FILES_ROOT=/files
      - DATA_DIR=/data
      - ADMIN_USERNAME=${ADMIN_USERNAME:-admin}
      - ADMIN_PASSWORD=${ADMIN_PASSWORD:-admin}
```

#### download-center.env Example (Docker Mode)

For remote deployment, `.env` is transferred as `download-center.env`. Docker volume mounts use the `host-path:container-path` format. `DATA_VOLUME` and `FILES_VOLUME` are **host-side paths**, while inside the container they are always accessed as `/data` and `/files`.

| Variable | Host Path (user-configured) | Container Internal (fixed) | Purpose |
|----------|-----------------------------|---------------------------|---------|
| `DATA_VOLUME` | Varies by environment | `/data` | App data (users.json, sessions.json, links.json, etc.) |
| `FILES_VOLUME` | Varies by environment | `/files` | File root directory served by the file explorer |

Host path examples by environment:

| Environment | DATA_VOLUME | FILES_VOLUME |
|-------------|-------------|-------------|
| Synology NAS | `/volume1/web/download-center/data` | `/volume1/web` |
| Ubuntu server | `/opt/download-center/data` | `/srv/files` |
| Local dev | `./data` | `/path/to/files` |

#### Merging into an Existing docker-compose.yml

If the remote server already has a `docker-compose.yml`, you can add the download-center service directly. With this approach, set `REMOTE_COMPOSE` to deploy without transferring a separate `download-center.yml`.

Add the following service definition to your existing `docker-compose.yml`:

```yaml
# Add this service to your existing docker-compose.yml
# Same pattern as download-center.yml
services:
  # ... your existing services ...

  download-center:
    image: ${IMAGE_NAME:-download-center:latest}
    container_name: download-center
    restart: unless-stopped
    ports:
      - "${DC_PORT:-3000}:3000"
    volumes:
      - ${DATA_VOLUME}:/data          # App data
      - ${FILES_VOLUME}:/files        # File root directory
    environment:
      - PORT=3000
      - FILES_ROOT=/files
      - DATA_DIR=/data
      - APP_DIR_NAME=${APP_DIR_NAME:-download-center}
      - ADMIN_USERNAME=${ADMIN_USERNAME:-admin}
      - ADMIN_PASSWORD=${ADMIN_PASSWORD:-admin}
```

> **Notes on merging:**
> - The service definition above is identical to `download-center.yml`. It uses the same variable substitution like `${DATA_VOLUME}`, `${ADMIN_USERNAME:-admin}`, etc.
> - `deploy.sh` transfers the `.env` file to the remote server as `download-center.env` and runs `docker compose --env-file download-center.env -f docker-compose.yml up -d`. Variables like `DATA_VOLUME`, `FILES_VOLUME`, `ADMIN_USERNAME` are automatically substituted via `download-center.env`.
> - Set `REMOTE_COMPOSE=/opt/docker/docker-compose.yml` in `.env` to have `deploy.sh` restart the container using that file.

### Architecture Diagram

```
┌──────────────────────────────────────────────────────────────┐
│  deploy.sh                                                   │
│                                                              │
│  local          → build → node server.js                     │
│  local-docker   → docker build → compose up                  │
│  remote         → build → mkdir → scp(tar+.env) → restart    │
│  remote-docker  → docker build → mkdir → backup → scp        │
│                   → docker load → compose up                  │
└──────────────────────────────────────────────────────────────┘

Docker internal structure:
┌─ Container ──────────────────────────────┐
│  /app/server.js   (Next.js standalone)   │
│  /data/           ← DATA_VOLUME mount    │
│  /files/          ← FILES_VOLUME mount   │
│  Port 3000                               │
└──────────────────────────────────────────┘
```

### Development Mode

```bash
# Set environment variable
export FILES_ROOT=/path/to/files

# Start dev server (Hot Reload)
npm run dev

# Access: http://localhost:3000
```

### Important Notes

- **FILES_ROOT** must be set. The server will not start without it.
- In Docker deployment, if **DATA_VOLUME** and **FILES_VOLUME** are on the same physical volume, file moves are faster (rename vs copy).
- In NAS environments with limited RAM (e.g., 2GB), streaming is automatically applied for large file operations.
- On first run, the admin account is auto-created using the `ADMIN_USERNAME` / `ADMIN_PASSWORD` environment variables.
- The data directory (`DATA_VOLUME`) must be preserved permanently. It persists across Docker redeployments.

---

## License

MIT
