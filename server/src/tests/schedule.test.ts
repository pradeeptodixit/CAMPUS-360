import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';

describe('Smart Timetable Boundary & Conflict Solver', () => {
  let facultyToken = '';
  let existing: {
    departmentId: { _id: string };
    roomId: { _id: string };
    facultyId: { _id: string };
    dayOfWeek: number;
    startMinutes: number;
    endMinutes: number;
    semester: number;
    section: string;
  };

  beforeAll(async () => {
    await setupTestDb();
    facultyToken = await loginAs('faculty@campus360.edu', 'Campus360@Demo2026');
    const scheds = await request(app).get('/api/v1/schedules').set('Authorization', `Bearer ${facultyToken}`);
    existing = scheds.body.data[0];
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('allows back-to-back sessions with touching boundaries without false conflict', async () => {
    const res = await request(app)
      .post('/api/v1/schedules/check-conflicts')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        departmentId: existing.departmentId._id,
        roomId: existing.roomId._id,
        facultyId: existing.facultyId._id,
        dayOfWeek: existing.dayOfWeek,
        startMinutes: existing.endMinutes,
        endMinutes: existing.endMinutes + 60,
        semester: existing.semester,
        section: existing.section,
      });
    expect(res.status).toBe(200);
    expect(res.body.data.conflicts.length).toBe(0);
  });

  it('rejects schedule creation when end time is before or equal to start time', async () => {
    const res = await request(app)
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        title: 'Invalid Time Range',
        departmentId: existing.departmentId._id,
        roomId: existing.roomId._id,
        facultyId: existing.facultyId._id,
        dayOfWeek: 4,
        startMinutes: 600,
        endMinutes: 540,
        semester: 6,
        section: 'A',
      });
    expect(res.status).toBe(400);
  });
});
