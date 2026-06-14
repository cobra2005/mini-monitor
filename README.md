# Mini Monitor

Ứng dụng uptime monitoring — monorepo TypeScript với frontend React và backend NestJS.

## Yêu cầu

- Node.js 20+
- npm 10+

## Cấu trúc dự án

```text
mini-monitor/
├── frontend/     # React 19 + Vite + Mantine v9 + Tailwind v4
├── backend/      # NestJS 11 + WebSockets + Prisma v7 + SQLite
└── _legacy/      # Code Express monolith cũ (tham khảo khi migrate)
```

## Cài đặt

```bash
npm install
```

## Chạy development

Chạy cả backend và frontend:

```bash
npm run dev
```

Hoặc chạy riêng từng phần:

```bash
npm run dev:backend   # http://localhost:3001
npm run dev:frontend  # http://localhost:5173
```

## URLs

| Service  | URL |
|----------|-----|
| Frontend | http://localhost:5173 |
| API Health | http://localhost:3001/api/health |
| API Monitors | http://localhost:3001/api/monitors |
| WebSocket | Socket.IO trên port 3001 |

## Database (Prisma + SQLite)

Backend sử dụng Prisma v7 (ESM). `package.json` có `"type": "module"`.

```bash
cd backend
npx prisma generate
npx prisma migrate dev
```

File database: `backend/data/mini-monitor.db`
Prisma Client được generate tại: `backend/generated/`

## Build production

```bash
npm run build
```

## Roadmap migrate

| Phase | Nội dung | Trạng thái |
|-------|----------|------------|
| 2 | REST API monitors CRUD + pause/resume | Done |
| 3 | Monitor runner engine + checkers | Done |
| 4 | WebSocket real-time (monitorList, heartbeat) | Done |
| 5 | Frontend dashboard UI | Tiếp theo |

### API Endpoints (Phase 2)

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/monitors` | Danh sách monitor (kèm `latest_heartbeat`, `uptime_percent`) |
| `GET` | `/api/monitors/:id` | Chi tiết một monitor |
| `POST` | `/api/monitors` | Tạo monitor mới |
| `PUT` | `/api/monitors/:id` | Cập nhật monitor |
| `DELETE` | `/api/monitors/:id` | Xóa monitor |
| `POST` | `/api/monitors/:id/pause` | Tạm dừng (`active = false`) |
| `POST` | `/api/monitors/:id/resume` | Tiếp tục (`active = true`) |
| `GET` | `/api/monitors/:id/heartbeats` | Lịch sử heartbeat (`?limit=20&offset=0`) |
| `GET` | `/api/monitors/:id/stats` | Thống kê uptime (`?hours=24`) |

Mỗi thao tác CRUD/pause/resume sẽ emit `monitorList` qua WebSocket. Monitor runner tự động check theo `interval`, retry khi lỗi, và emit `heartbeat` real-time.

### Monitor Engine (Phase 3)

- **HTTP checker** (`web`, `app`): axios GET/HEAD, status 200–299 = UP
- **Postgres checker**: kết nối + chạy query (mặc định `SELECT 1`)
- **Scheduler**: `setTimeout` với `interval` / `retry_interval`
- **Retry**: `PENDING` khi chưa hết `max_retries`, sau đó `DOWN`
- **Lifecycle**: `startAll()` khi server khởi động; `start`/`stop` khi CRUD/pause/resume

Tham chiếu logic cũ trong thư mục `_legacy/`.
