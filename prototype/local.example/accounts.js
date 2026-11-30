/* ============================================================================
   HabitCrafts — local.example/accounts.js

   The shape of prototype/local/accounts.js, which is git-ignored. Copy this
   folder to prototype/local/ and fill in your own account's data. The key is
   the signed-in user's id (data.js: user.id).
   ========================================================================= */

export const ACCOUNTS = {
  'u-mark': {
    /* Optional. The Goals tab and the daily lesson read this. */
    goals: {
      coreSkills: [/* { id: 'W', label: 'Words', base, level, next, nextLabel } */],
      quests: [{
        id: 'q-main', subject: 'Japanese', title: 'Your big goal', person: 'a friend',
        endState: 'What done looks like', due: '2027-03-31', why: '', checkIn: 'Sundays',
        english: [], roots: [],
        skills: [/* { id, title, cores, canDo, due, milestone, keyPhrase, questions, items: [{ jp, en, kind, state }] } */],
      }],
      otherGoals: [],
      recommended: [],
    },
    /* Optional. One course, shown on Sheets. Words in hiragana. */
    jpCourse: {
      course: 'Your course name',
      missing: [],
      lessons: [
        { n: 1, source: 'lesson-1.pdf', items: [['ほん', 'book']] },
      ],
    },
  },
};
