import { describe, expect, it } from 'vitest';
import { eligibility } from '../modules/exams/eligibility.js';

const now = new Date('2026-01-01');
const future = new Date(now.getTime()+1000);
const exam = {status:'PUBLISHED', opensAt:null, closesAt:null, maxAttempts:1};
describe('student exam eligibility', () => {
  it.each([
    ['DRAFT','ACTIVE','draft'], ['ARCHIVED','ACTIVE','archived'],
    ['PUBLISHED','DROPPED','inactive'], ['PUBLISHED',undefined,'wrongBatch']
  ])('hides %s / %s', (status, membership, action) => {
    expect(eligibility({...exam,status:status!},membership,[],now)).toEqual({visible:false,action});
  });
  it('distinguishes visible windows and attempts', () => {
    expect(eligibility({...exam,opensAt:future},'ACTIVE',[],now)).toEqual({visible:true,action:'scheduled'});
    expect(eligibility({...exam,closesAt:now},'ACTIVE',[],now)).toEqual({visible:true,action:'closed'});
    expect(eligibility(exam,'ACTIVE',[],now).action).toBe('start');
    for (const [status,expiresAt,action] of [
      ['IN_PROGRESS',future,'resume'], ['IN_PROGRESS',now,'exhausted'], ['GRADED',future,'exhausted']
    ] as const) expect(eligibility(exam,'ACTIVE',[{status,expiresAt}],now)).toEqual({visible:true,action});
  });
});
