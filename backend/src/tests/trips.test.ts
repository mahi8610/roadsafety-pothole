import request from 'supertest';
import { createApp } from '../app';

describe('live trip share endpoints', () => {
  const app = createApp();

  it('creates, updates, retrieves, and renders a live shared trip', async () => {
    const createRes = await request(app).post('/api/trips/share').send({
      destination: 'Coimbatore Junction',
      destLat: 11.0018,
      destLon: 76.9628,
      lat: 11.05,
      lon: 76.95,
      etaMinutes: 18,
      remainingKm: 6.4,
      speedKmh: 42,
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.token).toBeTruthy();
    expect(createRes.body.trackPath).toBe(`/track/${createRes.body.token}`);

    const token = createRes.body.token as string;

    const patchRes = await request(app)
      .patch(`/api/trips/share/${token}`)
      .send({ lat: 11.03, lon: 76.955, etaMinutes: 12, remainingKm: 4.1, speedKmh: 48 });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.trip.lat).toBe(11.03);
    expect(patchRes.body.trip.etaMinutes).toBe(12);

    const getRes = await request(app).get(`/api/trips/share/${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.trip.destination).toBe('Coimbatore Junction');

    const htmlRes = await request(app).get(`/track/${token}`);
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.text).toContain('RoadSafe Live Trip');
  });

  it('returns 404 for unknown share token', async () => {
    const res = await request(app).get('/api/trips/share/nonexistenttoken');
    expect(res.status).toBe(404);
  });
});
