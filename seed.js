// seed.js - 把达人 GMV 数据写入本地 Redis
// 使用方式：node seed.js
//
// 数据存储设计：
//   1) Sorted Set "creators:gmv"  —— score = GMV，member = 达人 handle
//      用于按 GMV 排名快速取榜单
//   2) Hash      "creator:<handle>" —— 字段：handle / gmv / rank
//      用于按 handle 快速查详情

const { createClient } = require('redis');

const data = [
  { rank: 1,  handle: 'keepingupwithkaylie',   gmv: 201000 },
  { rank: 2,  handle: 'emilyfashion4',         gmv: 179800 },
  { rank: 3,  handle: 'tegan_614',             gmv: 109100 },
  { rank: 4,  handle: 'miranda.shopmama',      gmv: 90200  },
  { rank: 5,  handle: 'kelseyyyshops',         gmv: 67900  },
  { rank: 6,  handle: 'mackcamille',           gmv: 50300  },
  { rank: 7,  handle: 'officially.cas',        gmv: 42500  },
  { rank: 8,  handle: 'stephhh.jo',            gmv: 41500  },
  { rank: 9,  handle: 'brookeabarcia',         gmv: 39400  },
  { rank: 10, handle: 'thee.amandashow',       gmv: 37000  },
  { rank: 11, handle: 'blakesmidsizeedit',     gmv: 31000  },
  { rank: 12, handle: 'blackbarndo_onthehill', gmv: 29000  },
  { rank: 13, handle: 'carlieevans5',          gmv: 19000  },
  { rank: 14, handle: 'inkayliescloset',       gmv: 19000  },
  { rank: 15, handle: 'styledby.cindy',        gmv: 17000  },
  { rank: 16, handle: 'yourfriendken',         gmv: 16000  },
  { rank: 17, handle: 'anabelsoto93',          gmv: 11900  },
  { rank: 18, handle: 'megmegggs',             gmv: 11200  },
  { rank: 19, handle: 'contentwithkaylie',     gmv: 10100  },
];

(async () => {
  const url = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  const client = createClient({ url });
  client.on('error', (err) => console.error('Redis Client Error', err));

  await client.connect();
  console.log(`Connected to ${url}`);

  // 清掉旧数据
  await client.del('creators:gmv');
  for (const c of data) {
    await client.del(`creator:${c.handle}`);
  }

  // 写入 Sorted Set + Hash
  for (const c of data) {
    await client.zAdd('creators:gmv', { score: c.gmv, value: c.handle });
    await client.hSet(`creator:${c.handle}`, {
      handle: c.handle,
      gmv: String(c.gmv),
      rank: String(c.rank),
    });
  }

  const total = await client.zCard('creators:gmv');
  console.log(`Seeded ${total} creators into Redis.`);

  await client.quit();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
