# Creator GMV Dashboard · Local Redis

一个最小可运行的 Web App，把本地 Redis 里的 key/value 展示成一个达人 GMV 排行榜，并附带一个通用的 Key Explorer。

## 文件

- `seed.js`   把 19 位达人的 GMV 数据写进本地 Redis
- `server.js` Node.js + Express 后端，提供 REST API
- `public/index.html` 前端页面（无构建，开箱即用）
- `package.json` 依赖

## 数据存储设计

- `creators:gmv` —— **Sorted Set**，`score = GMV`、`member = handle`，天然支持按 GMV 倒序取榜
- `creator:<handle>` —— **Hash**，存 `{ handle, gmv, rank }`，方便按 handle 查详情

这样 leaderboard 用一次 `ZRANGE … REV WITHSCORES` 就能拿到，单条详情用 `HGETALL` 即可。

## 快速开始

```bash
# 1. 准备本地 Redis（任选其一）
brew services start redis
# 或
docker run -d --name redis -p 6379:6379 redis:7

# 2. 安装依赖
cd /path/to/this/folder
npm install

# 3. 把数据塞进 Redis
node seed.js

# 4. 启动 Web 服务
node server.js
# Dashboard running at http://localhost:3000
```

打开浏览器访问 <http://localhost:3000>，能看到：

- **Leaderboard** —— 19 位达人的 GMV 排行榜，前三名带金 / 银 / 铜配色，附 GMV 分布条
- **Key Explorer** —— 输入 pattern（如 `*` 或 `creator:*`）扫描 Redis，点任意 key 查看其 value

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查（PING Redis） |
| GET | `/api/creators?top=N` | Top N 达人，按 GMV 倒序 |
| GET | `/api/creators/:handle` | 单个达人详情（含实时排名） |
| GET | `/api/keys?pattern=*` | SCAN 列出 key + type + ttl |
| GET | `/api/value?key=...` | 按类型自动读取 value |

## 环境变量

- `REDIS_URL` 默认 `redis://127.0.0.1:6379`
- `PORT` 默认 `3000`
