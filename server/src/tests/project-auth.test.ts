import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setupTestDb, teardownTestDb, loginAs } from './setup.js';
import { Department, Institution, User } from '../models/index.js';

describe('Granular Project Studio Authorization Matrix', () => {
  let ownerToken = '';
  let memberToken = '';
  let outsiderToken = '';
  let ownerId = '';
  let memberId = '';
  let projectId = '';
  let ownerTaskId = '';
  let memberTaskId = '';

  beforeAll(async () => {
    await setupTestDb();
    ownerToken = await loginAs('student@campus360.edu', 'Campus360@Demo2026');
    memberToken = await loginAs('diya.student@campus360.edu', 'Campus360@Demo2026');
    outsiderToken = await loginAs('rohan.student@campus360.edu', 'Campus360@Demo2026');

    ownerId = (await User.findOne({ email: 'student@campus360.edu' }))!._id.toString();
    memberId = (await User.findOne({ email: 'diya.student@campus360.edu' }))!._id.toString();

    const created = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Auth Matrix Public Project',
        description: 'Testing owner, contributor, and outsider boundaries.',
        category: 'Engineering',
        visibility: 'PUBLIC',
        requiredSkills: ['TypeScript'],
      });
    projectId = created.body.data._id;

    // Member joins attempting to pass role: LEAD (must be downgraded to CONTRIBUTOR)
    const joinRes = await request(app)
      .post(`/api/v1/projects/${projectId}/join`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ role: 'LEAD' });
    expect(joinRes.status).toBe(200);
    const joinedMember = joinRes.body.data.members.find(
      (m: { userId: string }) => m.userId.toString() === memberId
    );
    expect(joinedMember.role).toBe('CONTRIBUTOR');

    const t1 = await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Owner Task', assigneeId: ownerId, priority: 'HIGH' });
    ownerTaskId = t1.body.data._id;

    const t2 = await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Member Task', assigneeId: memberId, priority: 'MEDIUM' });
    memberTaskId = t2.body.data._id;
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('rejects cross-institution departmentId during project creation', async () => {
    const otherInst = await Institution.create({ name: 'Other', code: 'OTHR2' });
    const otherDept = await Department.create({ institutionId: otherInst._id, name: 'Physics', code: 'PHY' });

    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Invalid Dept Project',
        description: 'Should be rejected for cross-tenant departmentId.',
        departmentId: otherDept._id.toString(),
      });
    expect(res.status).toBe(400);
  });

  it('blocks outsider from adding tasks, comments, or milestones even on a PUBLIC project', async () => {
    const taskRes = await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ title: 'Injected task' });
    expect(taskRes.status).toBe(403);

    const commentRes = await request(app)
      .post(`/api/v1/projects/${projectId}/comments`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ content: 'Unauthorized comment' });
    expect(commentRes.status).toBe(403);

    const milestoneRes = await request(app)
      .post(`/api/v1/projects/${projectId}/milestones`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ title: 'Bad milestone', dueDate: new Date(Date.now() + 86400000).toISOString() });
    expect(milestoneRes.status).toBe(403);
  });

  it('prevents ordinary CONTRIBUTOR from managing milestones, deleting tasks, deleting project, or requesting mentor', async () => {
    const ms = await request(app)
      .post(`/api/v1/projects/${projectId}/milestones`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ title: 'Member milestone', dueDate: new Date(Date.now() + 86400000).toISOString() });
    expect(ms.status).toBe(403);

    const delTask = await request(app)
      .delete(`/api/v1/projects/tasks/${memberTaskId}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(delTask.status).toBe(403);

    const delProj = await request(app)
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(delProj.status).toBe(403);

    const mentor = await request(app)
      .post(`/api/v1/projects/${projectId}/request-mentor`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(mentor.status).toBe(403);
  });

  it('restricts task mutations: member can update status of own task, not owner task or title/priority', async () => {
    const stealTask = await request(app)
      .patch(`/api/v1/projects/tasks/${ownerTaskId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ status: 'DONE' });
    expect(stealTask.status).toBe(403);

    const changeMeta = await request(app)
      .patch(`/api/v1/projects/tasks/${memberTaskId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ title: 'Hijacked Title' });
    expect(changeMeta.status).toBe(403);

    const ownStatus = await request(app)
      .patch(`/api/v1/projects/tasks/${memberTaskId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ status: 'IN_PROGRESS' });
    expect(ownStatus.status).toBe(200);
    expect(ownStatus.body.data.task.status).toBe('IN_PROGRESS');
  });

  it('allows owner to add milestone, assign only members, delete task, and delete project', async () => {
    const badAssign = await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Bad assignee', assigneeId: '000000000000000000000000' });
    expect(badAssign.status).toBe(400);

    const ms = await request(app)
      .post(`/api/v1/projects/${projectId}/milestones`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'MVP Milestone', dueDate: new Date(Date.now() + 86400000).toISOString() });
    expect(ms.status).toBe(201);

    const delTask = await request(app)
      .delete(`/api/v1/projects/tasks/${memberTaskId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delTask.status).toBe(200);

    const delProj = await request(app)
      .delete(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delProj.status).toBe(200);
  });
});
