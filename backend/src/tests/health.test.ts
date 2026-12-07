import request from 'supertest';
import { createApp } from '../app';

describe('GET /health', () => {
  it('returns 200 with status ok and an ISO timestamp', async () => {
    const app = createApp();
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.time).toBe('string');
    expect(Number.isNaN(Date.parse(res.body.time))).toBe(false);
  });
});
