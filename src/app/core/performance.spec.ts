import { Project, ProjectEvent, ProjectEventType, User } from './models';
import { projectTiming, technicianStats } from './performance';

const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString();

const STATUS: Record<ProjectEventType, Project['status']> = {
  submitted: 'pending',
  assigned: 'pending',
  review_started: 'in_review',
  changes_requested: 'changes_requested',
  resubmitted: 'in_review',
  approved: 'approved',
  rejected: 'rejected',
};

function project(steps: [ProjectEventType, number, string][], assigneeId: string | null = 'tech'): Project {
  const history: ProjectEvent[] = steps.map(([type, at, actorId]) => ({
    at: day(at),
    type,
    status: STATUS[type],
    actorId,
    actor: actorId,
    note: '',
  }));
  return {
    id: 'p',
    code: '1001',
    status: history.at(-1)!.status,
    assigneeId,
    history,
    details: { title: 'Projecto' },
  } as Project;
}

describe('projectTiming', () => {
  it('stops the technician clock while the investor makes corrections', () => {
    const timing = projectTiming(
      project([
        ['submitted', 0, 'investor'],
        ['assigned', 2, 'boss'],
        ['review_started', 5, 'tech'],
        ['changes_requested', 10, 'tech'],
        ['resubmitted', 30, 'investor'],
        ['approved', 34, 'tech'],
      ]),
      day(100),
    )!;
    expect(timing.toAssignDays).toBe(2);
    expect(timing.toFirstActionDays).toBe(3);
    expect(timing.investorDays).toBe(20);
    expect(timing.reviewDays).toBe(12); // 32 days since assignment, 20 of them with the investor
    expect(timing.totalDays).toBe(34);
    expect(timing.rounds).toBe(1);
  });

  it('measures an open review up to now and from the latest assignment', () => {
    const timing = projectTiming(
      project([
        ['submitted', 0, 'investor'],
        ['assigned', 1, 'boss'],
        ['assigned', 6, 'boss'],
      ]),
      day(10),
    )!;
    expect(timing.decidedAt).toBeNull();
    expect(timing.toAssignDays).toBe(1);
    expect(timing.reviewDays).toBe(4);
    expect(timing.toFirstActionDays).toBeNull();
  });

  it('ignores drafts', () => {
    expect(projectTiming({ history: [] } as unknown as Project, day(1))).toBeNull();
  });
});

describe('technicianStats', () => {
  it('averages decided projects per technician and counts the open ones', () => {
    const tech = { id: 'tech', name: 'T', staffLevel: 'technician' } as User;
    const boss = { id: 'boss', name: 'B', staffLevel: 'supervisor' } as User;
    const timings = [
      projectTiming(project([['submitted', 0, 'i'], ['assigned', 0, 'boss'], ['approved', 10, 'tech']]), day(50))!,
      projectTiming(project([['submitted', 0, 'i'], ['assigned', 0, 'boss'], ['rejected', 20, 'tech']]), day(50))!,
      projectTiming(project([['submitted', 0, 'i'], ['assigned', 0, 'boss']]), day(50))!,
    ];
    expect(technicianStats(timings, [tech, boss])).toEqual([
      expect.objectContaining({ userId: 'tech', open: 1, approved: 1, rejected: 1, avgReviewDays: 15, avgRounds: 0 }),
    ]);
  });
});
