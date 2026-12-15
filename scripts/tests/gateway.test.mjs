import { test } from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import { EventEmitter } from 'node:events';
import { Readable, Writable } from 'node:stream';
import gateway from '../../api/gateway.js';

async function submit(t, failures, failAfterSend = false) {
  let sent = 0;
  const calls = [];
  const body = '{"question":"Grüße"}';
  t.mock.method(https, 'request', options => {
    calls.push(options);
    const upstream = new Writable({
      write(data, _, done) {
        sent++;
        assert.equal(data.toString(), body);
        done();
      },
      final(done) {
        if (failAfterSend) return done(new Error('Peer disconnected'));
        const response = Readable.from(['ok']);
        response.statusCode = 201;
        response.headers = { 'set-cookie': ['dw_session=test; Secure; HttpOnly'], connection: 'close' };
        upstream.emit('response', response);
        done();
      }
    });
    upstream.setTimeout = () => {};
    process.nextTick(() => {
      const socket = new EventEmitter();
      upstream.emit('socket', socket);
      if (calls.length <= failures) upstream.destroy(new Error('Handshake failed'));
      else socket.emit('secureConnect');
    });
    return upstream;
  });
  const req = Object.assign(Readable.from([body]), {
    method: 'POST', url: '/api/v1/auth/login?mode=check', socket: {remoteAddress: '127.0.0.1'},
    headers: {host: 'wrong.example', cookie: 'test=1', 'x-forwarded-for': 'untrusted'}
  });
  const headers = {};
  const res = new Writable({write(data, enc, done) { done(); }});
  res.setHeader = (key, value) => { headers[key.toLowerCase()] = value; };
  await gateway(req, res);
  return { calls, sent, headers, status: res.statusCode };
}

test('a TLS retry sends the body once and preserves the session cookie', async t => {
  const {calls, sent, headers, status} = await submit(t, 1);
  assert.equal(calls.length, 2);
  assert.equal(sent, 1);
  assert.equal(status, 201);
  assert.equal(calls[1].hostname, 'deutschwelt-api.vecosis.shop');
  assert.equal(calls[1].path, '/api/v1/auth/login?mode=check');
  assert.equal(calls[1].headers['x-forwarded-for'], '127.0.0.1');
  assert.equal(calls[1].headers.cookie, 'test=1');
  assert.equal(headers.connection, undefined);
  assert.equal(headers['cache-control'], 'private, no-store');
  assert.equal(headers['set-cookie'][0], 'dw_session=test; Secure; HttpOnly');
});
test('a failed connection cannot send credentials', async t => {
  const {calls, sent, status} = await submit(t, 2);
  assert.equal(calls.length, 2);
  assert.equal(sent, 0);
  assert.equal(status, 502);
});
test('a failure after sending a request never replays it', async t => {
  const {calls, sent, status} = await submit(t, 0, true);
  assert.equal(calls.length, 1);
  assert.equal(sent, 1);
  assert.equal(status, 502);
});
