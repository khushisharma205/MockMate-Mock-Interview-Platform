const assert = require('node:assert/strict');
const test = require('node:test');

const originalClientUrl = process.env.CLIENT_URL;
const originalNodeEnv = process.env.NODE_ENV;
delete process.env.CLIENT_URL;
process.env.NODE_ENV = 'test';
const app = require('../app');
if (originalClientUrl === undefined) {
  delete process.env.CLIENT_URL;
} else {
  process.env.CLIENT_URL = originalClientUrl;
}
if (originalNodeEnv === undefined) {
  delete process.env.NODE_ENV;
} else {
  process.env.NODE_ENV = originalNodeEnv;
}

test('API responses set security headers and retain development CORS', async () => {
  let server;
  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve);
    server.once('error', reject);
  });

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`, {
      headers: {
        Origin: 'http://localhost:5173',
        Connection: 'close'
      }
    });

    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('content-security-policy'), null);
    assert.equal(response.headers.get('cross-origin-embedder-policy'), null);
    assert.equal(response.headers.get('strict-transport-security'), null);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
