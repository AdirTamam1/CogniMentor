// Minimal local server to write metrics payloads to scripts/data.json
// Run with: node scripts/save-metrics-server.js
// Expects POST /metrics with JSON { userId: string, metrics: ExerciseMetrics[] }

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 4000;
const DATA_PATH = path.join(__dirname, 'data.json');

const server = http.createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/metrics') {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }

  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    // Basic guard against huge payloads
    if (body.length > 1e6) {
      req.connection.destroy();
    }
  });

  req.on('end', () => {
    try {
      const payload = JSON.parse(body || '{}');
      fs.writeFileSync(DATA_PATH, JSON.stringify(payload, null, 2), 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', saved: DATA_PATH }));
      console.log(`[save-metrics-server] Saved ${payload.metrics?.length || 0} records for user ${payload.userId || 'unknown'} -> ${DATA_PATH}`);
    } catch (err) {
      console.error('[save-metrics-server] Failed to save metrics', err);
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'error', message: err.message }));
    }
  });
});

server.listen(PORT, () => {
  console.log(`[save-metrics-server] Listening on http://localhost:${PORT}`);
  console.log(`[save-metrics-server] Will write to ${DATA_PATH}`);
});
