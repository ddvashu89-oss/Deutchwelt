import { describe, expect, it } from 'vitest';
import { summarizeDashboard } from '../modules/admin/dashboardInsights.js';

describe('admin daily overview', () => {
  it('separates pending work, student risk, course readiness and seat capacity', () => {
    const today = new Date('2026-12-18T12:00:00Z');
    const result = summarizeDashboard({
      courses: [
        { id:'ready', title:'A1', level:'A1', status:'PUBLISHED', units:[{lessons:[{status:'PUBLISHED',contentBlocks:[{}]}]}] },
        { id:'empty', title:'B1', level:'B1', status:'PUBLISHED', units:[{lessons:[{status:'PUBLISHED',contentBlocks:[]}]}] },
        { id:'exercise', title:'A2', level:'A2', status:'PUBLISHED', units:[{lessons:[{status:'PUBLISHED',contentBlocks:[],exercises:[{}]}]}] }
      ],
      batches: [{id:'b1',name:'Morning',level:'A1',maxStudents:15,activeCount:12,isActive:true,startDate:today,teachers:['Teacher']}],
      students: [
        {id:'s1',name:'One',level:'A1',approved:true,batches:0,joined:'2026-11-01',activity:['2026-11-20'],started:true,lowScore:true},
        {id:'s2',name:'Two',level:'A1',approved:true,batches:1,joined:'2026-11-01',activity:[],started:false,lowScore:false},
        {id:'s3',name:'Three',level:'A1',approved:false,pending:true,batches:0,joined:'2026-11-01',activity:[],started:false,lowScore:false},
        {id:'s4',name:'Four',level:'A1',approved:false,pending:false,batches:0,joined:'2026-11-01',activity:[],started:false,lowScore:false}
      ],
      applications:[{status:'SUBMITTED'},{status:'HIRED'}],enquiries:[{status:'NEW'},{status:'RESOLVED'}],
      examReviews:2,writingReviews:3,speakingReviews:4
    }, today);
    expect(result.actions).toEqual({pendingStudents:1,pendingTeachers:1,newEnquiries:1,unassignedStudents:1});
    expect(result.courses.map(item=>item.ready)).toEqual([true,false,true]);
    expect(result.courses[1].emptyLessons).toBe(1);
    expect(result.students).toMatchObject({inactiveCount:1,neverStartedCount:1,lowScoreCount:1});
    expect(result.students.attention.map(item=>item.id)).toEqual(['s1','s2']);
    expect(result.batches[0].remaining).toBe(3);
    expect(result.reviews).toEqual({exams:2,writing:3,speaking:4});
  });
});
