// server.js - 简易 Redis 数据展示后端
// 使用方式：
//   1) 确保本地 Redis 在 127.0.0.1:6379 跑起来 (brew services start redis 或 docker run -p 6379:6379 redis)
//   2) node seed.js   （把达人数据塞进去）
//   3) node server.js （启动 web 服务 http://localhost:3000）

const path = require('path');
const express = require('express');
const cors = require('cors');
const { createClient } = require('redis');

const PORT = process.env.PORT || 3000;
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

const client = createClient({ url: REDIS_URL });
client.on('error', (err) => console.error('Redis Client Error', err));

// --- API ---

// 健康检查
app.get('/api/health', async (_req, res) => {
  try {
    const pong = await client.ping();
    res.json({ ok: true, redis: pong, url: REDIS_URL });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// 列出所有 key（带类型 + ttl，方便通用浏览）
app.get('/api/keys', async (req, res) => {
  try {
    const pattern = req.query.pattern || '*';
    const keys = [];
    for await (const key of client.scanIterator({ MATCH: pattern, COUNT: 200 })) {
      keys.push(key);
    }
    keys.sort();
    const meta = await Promise.all(
      keys.map(async (k) => {
        const [type, ttl] = await Promise.all([client.type(k), client.ttl(k)]);
        return { key: k, type, ttl };
      })
    );
    res.json({ count: meta.length, keys: meta });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// 通用：根据 key 取值（自动按类型读）
app.get('/api/value', async (req, res) => {
  try {
    const key = req.query.key;
    if (!key) return res.status(400).json({ error: 'missing key' });
    const type = await client.type(key);
    let value;
    switch (type) {
      case 'string': value = await client.get(key); break;
      case 'hash':   value = await client.hGetAll(key); break;
      case 'list':   value = await client.lRange(key, 0, -1); break;
      case 'set':    value = await client.sMembers(key); break;
      case 'zset':   value = await client.zRangeWithScores(key, 0, -1, { REV: true }); break;
      default:       value = null;
    }
    res.json({ key, type, value });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// 业务接口：拿 Top N 达人（按 GMV 倒序）
app.get('/api/creators', async (req, res) => {
  try {
    const top = Number(req.query.top || 100);
    const entries = await client.zRangeWithScores('creators:gmv', 0, top - 1, { REV: true });
    const result = await Promise.all(
      entries.map(async (e, i) => {
        const detail = await client.hGetAll(`creator:${e.value}`);
        return {
          rank: i + 1,
          handle: e.value,
          gmv: Number(e.score),
          stored_rank: detail.rank ? Number(detail.rank) : null,
        };
      })
    );
    res.json({ count: result.length, creators: result });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// 单个达人详情
app.get('/api/creators/:handle', async (req, res) => {
  try {
    const handle = req.params.handle;
    const detail = await client.hGetAll(`creator:${handle}`);
    if (!detail || Object.keys(detail).length === 0) {
      return res.status(404).json({ error: 'not found' });
    }
    const live_rank = await client.zRevRank('creators:gmv', handle);
    res.json({
      handle,
      gmv: Number(detail.gmv || 0),
      stored_rank: detail.rank ? Number(detail.rank) : null,
      live_rank: live_rank == null ? null : live_rank + 1,
    });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

(async () => {
  await client.connect();
  console.log(`Connected to Redis at ${REDIS_URL}`);
  app.listen(PORT, () => {
    console.log(`Dashboard running at http://localhost:${PORT}`);
  });
})();
