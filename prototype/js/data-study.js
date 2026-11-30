/* ============================================================================
   HabitCrafts — data-study.js
   THE STUDENT LAYER'S FIXTURES.                         E4 · Students

   Two study sheets, the lessons a build makes from each, and one study group.
   Plain exported objects, no dependencies, same rule as data.js: only the
   store and persistence.js may import this file. A view never does.

   ------------------------------------------------------------------------
   WHERE THE WORDS CAME FROM
   ------------------------------------------------------------------------
   Every line below was written for this prototype. None of it is copied from
   a textbook. The open textbooks a real student would study from (OpenStax,
   Khan Academy, CK-12) are licensed non-commercial, and this repository is
   public, so the sample sheets are original on purpose. Facts are standard
   intro-course material; the ATP total is given as a range because textbooks
   disagree on it.

   ------------------------------------------------------------------------
   THE SHAPE OF A LESSON, AND WHY IT IS MOSTLY QUESTIONS
   ------------------------------------------------------------------------
   Testing yourself beats rereading, by a wide margin, even though rereading
   feels like it is working. So a lesson is one or two short "idea" cards and
   then questions. Card kinds:

     idea    { title, body }                      one idea, read in seconds
     anim    { anim, title, caption }             an animation that IS the idea
     recall  { prompt, answer }                   think, reveal, grade yourself
     check   { prompt, options[], correct }       one tap

   `line` on any card is the 1-based line of the student's own sheet it came
   from. The lesson player prints it, so a student can check any claim against
   the page their teacher gave them. Same idea as the provenance line in
   Sources, scaled down to a one-page sheet.
   ========================================================================= */

export const STUDY_SHEETS = [
  {
    id: 'sheet-bio-resp',
    course: 'BIO 110',
    title: 'Unit 3 review: Cellular respiration',
    teacher: 'Dr. Okafor',
    kind: 'Photo of a printed review sheet',
    blurb: 'One page, nine lines. The kind of sheet handed out the week before a unit exam.',
    lines: [
      'Overall: glucose + 6 O2 makes 6 CO2 + 6 H2O + ATP',
      'Glycolysis (cytoplasm): glucose splits into 2 pyruvate; net 2 ATP, 2 NADH',
      'Pyruvate oxidation (matrix): pyruvate becomes acetyl-CoA, releases CO2',
      'Krebs cycle (matrix): makes NADH, FADH2, a little ATP, releases CO2',
      'NAD+ and FAD are electron carriers; NADH and FADH2 are the loaded forms',
      'Electron transport chain (inner membrane): O2 is the final electron acceptor, forms water',
      'Chemiosmosis: the proton gradient drives ATP synthase',
      'Total yield: roughly 30 to 32 ATP per glucose',
      'No O2: fermentation (lactic acid or alcohol) regenerates NAD+',
    ],
    lessons: [
      {
        id: 'L1',
        title: 'The big picture',
        minutes: 3,
        cards: [
          { kind: 'idea', line: 1, title: 'Burning sugar, slowly',
            body: 'Your cells take apart glucose with oxygen and keep the energy as ATP. Carbon dioxide and water are what is left over.' },
          { kind: 'idea', line: 1, title: 'Four stages, in order',
            body: 'Glycolysis, then pyruvate oxidation, then the Krebs cycle, then the electron transport chain. Most of the ATP comes at the very end.' },
          { kind: 'check', line: 1, prompt: 'Which goes IN to cellular respiration?',
            options: ['Glucose and oxygen', 'Carbon dioxide and water', 'ATP and water'], correct: 0 },
          { kind: 'recall', line: 1, prompt: 'Name the three things that come OUT.',
            answer: 'Carbon dioxide, water and ATP.' },
          { kind: 'check', line: 8, prompt: 'Roughly how much ATP does one glucose give you?',
            options: ['About 2', 'About 30 to 32', 'About 100'], correct: 1 },
          { kind: 'recall', line: 1, prompt: 'Put the four stages in order.',
            answer: 'Glycolysis, pyruvate oxidation, Krebs cycle, electron transport chain.' },
        ],
      },
      {
        id: 'L2',
        title: 'Glycolysis',
        minutes: 4,
        cards: [
          { kind: 'anim', line: 2, anim: 'split', title: 'One glucose, two pyruvate',
            caption: 'A six-carbon sugar is split into two three-carbon pieces. It happens in the cytoplasm and needs no oxygen.' },
          { kind: 'check', line: 2, prompt: 'Where does glycolysis happen?',
            options: ['Mitochondrial matrix', 'Cytoplasm', 'Inner membrane'], correct: 1 },
          { kind: 'recall', line: 2, prompt: 'What is the NET ATP from glycolysis?',
            answer: '2 ATP (it spends 2 and makes 4).' },
          { kind: 'check', line: 2, prompt: 'Glucose has 6 carbons. Each pyruvate has...',
            options: ['6 carbons', '2 carbons', '3 carbons'], correct: 2 },
          { kind: 'recall', line: 2, prompt: 'Besides ATP, what loaded carrier does glycolysis make?',
            answer: '2 NADH.' },
          { kind: 'check', line: 2, prompt: 'Does glycolysis need oxygen?',
            options: ['Yes', 'No'], correct: 1 },
        ],
      },
      {
        id: 'L3',
        title: 'Pyruvate oxidation and the Krebs cycle',
        minutes: 4,
        cards: [
          { kind: 'idea', line: 3, title: 'Into the mitochondrion',
            body: 'Each pyruvate moves into the matrix, loses one carbon as CO2, and becomes acetyl-CoA. That is the ticket into the cycle.' },
          { kind: 'anim', line: 4, anim: 'cycle', title: 'The Krebs cycle, one turn',
            caption: 'Watch what comes off each turn: loaded carriers for the next stage, a little ATP, and CO2 you breathe out.' },
          { kind: 'check', line: 3, prompt: 'Pyruvate becomes ___ before the Krebs cycle.',
            options: ['Acetyl-CoA', 'Glucose', 'Lactic acid'], correct: 0 },
          { kind: 'recall', line: 4, prompt: 'Name the two loaded electron carriers the cycle makes.',
            answer: 'NADH and FADH2.' },
          { kind: 'check', line: 4, prompt: 'The CO2 you breathe out mostly comes from...',
            options: ['The electron transport chain', 'Pyruvate oxidation and the Krebs cycle', 'Glycolysis'], correct: 1 },
          { kind: 'recall', line: 5, prompt: 'Why do NADH and FADH2 matter?',
            answer: 'They carry electrons to the electron transport chain, where most ATP is made.' },
        ],
      },
      {
        id: 'L4',
        title: 'The electron transport chain',
        minutes: 4,
        cards: [
          { kind: 'idea', line: 6, title: 'The payoff stage',
            body: 'NADH and FADH2 hand their electrons to a chain of proteins in the inner membrane. Oxygen waits at the end and becomes water.' },
          { kind: 'idea', line: 7, title: 'A dam and a turbine',
            body: 'The chain pumps protons across the membrane. They flow back through ATP synthase, and that flow makes ATP. This is chemiosmosis.' },
          { kind: 'check', line: 6, prompt: 'What is the final electron acceptor?',
            options: ['NAD+', 'Oxygen', 'Glucose'], correct: 1 },
          { kind: 'recall', line: 7, prompt: 'What directly drives ATP synthase?',
            answer: 'Protons flowing back down their gradient.' },
          { kind: 'check', line: 6, prompt: 'Where is the electron transport chain?',
            options: ['Cytoplasm', 'Outer membrane', 'Inner mitochondrial membrane'], correct: 2 },
          { kind: 'recall', line: 6, prompt: 'What does oxygen become at the end of the chain?',
            answer: 'Water.' },
        ],
      },
      {
        id: 'L5',
        title: 'No oxygen: fermentation',
        minutes: 3,
        cards: [
          { kind: 'idea', line: 9, title: 'Keeping glycolysis alive',
            body: 'Without oxygen the chain stops and NAD+ runs out. Fermentation turns NADH back into NAD+, so glycolysis can keep making its 2 ATP.' },
          { kind: 'check', line: 9, prompt: 'What does fermentation regenerate?',
            options: ['NAD+', 'Oxygen', 'Glucose'], correct: 0 },
          { kind: 'recall', line: 9, prompt: 'Name the two kinds of fermentation.',
            answer: 'Lactic acid (your muscles) and alcohol (yeast).' },
          { kind: 'check', line: 9, prompt: 'With no oxygen, how much ATP per glucose?',
            options: ['About 30', 'About 2', 'None'], correct: 1 },
          { kind: 'recall', line: 6, prompt: 'Why does the chain stop without oxygen?',
            answer: 'Nothing is left to accept the electrons at the end.' },
        ],
      },
    ],
  },

  {
    id: 'sheet-psy-memory',
    course: 'PSYC 101',
    title: 'My notes for exam 2: Memory',
    teacher: null,         /* a sheet the student made: no teacher to credit */
    kind: 'Photo of my own notes',
    blurb: 'Notes written from the lectures. Mostly definitions and one model.',
    lines: [
      'Three-store model: sensory memory, short-term memory, long-term memory',
      'Short-term memory holds about 7 (plus or minus 2) items; chunking stretches it',
      'Encoding, storage, retrieval',
      'Explicit memory (episodic, semantic) vs implicit memory (procedural)',
      'Levels of processing: deeper encoding lasts longer',
      'Forgetting curve: most forgetting happens soon after learning',
      'Serial position effect: primacy and recency',
      'Interference: proactive (old blocks new) vs retroactive (new blocks old)',
      'Testing effect: recalling strengthens memory more than rereading',
    ],
    lessons: [
      {
        id: 'L1',
        title: 'Three places a memory lives',
        minutes: 4,
        cards: [
          { kind: 'anim', line: 1, anim: 'stores', title: 'Sensory, short-term, long-term',
            caption: 'Most of what you notice fades in a second. What you pay attention to moves on. What you rehearse can stay.' },
          { kind: 'check', line: 2, prompt: 'Short-term memory holds roughly how many items?',
            options: ['About 3', 'About 7', 'About 50'], correct: 1 },
          { kind: 'recall', line: 2, prompt: 'What is chunking?',
            answer: 'Grouping items into bigger units (like 555 0142 instead of 5,5,5,0,1,4,2) so more fits.' },
          { kind: 'check', line: 1, prompt: 'What moves information from sensory to short-term memory?',
            options: ['Attention', 'Sleep', 'Interference'], correct: 0 },
          { kind: 'recall', line: 3, prompt: 'Name the three steps of memory.',
            answer: 'Encoding, storage, retrieval.' },
        ],
      },
      {
        id: 'L2',
        title: 'Kinds of memory',
        minutes: 3,
        cards: [
          { kind: 'idea', line: 4, title: 'Things you can say, things you can do',
            body: 'Explicit memory is what you can say out loud: events (episodic) and facts (semantic). Implicit memory shows up in what you do, like riding a bike.' },
          { kind: 'check', line: 4, prompt: 'Remembering your 16th birthday is...',
            options: ['Episodic', 'Semantic', 'Procedural'], correct: 0 },
          { kind: 'check', line: 4, prompt: 'Knowing Paris is the capital of France is...',
            options: ['Episodic', 'Semantic', 'Procedural'], correct: 1 },
          { kind: 'recall', line: 4, prompt: 'Give an example of procedural memory.',
            answer: 'Typing, riding a bike, tying shoelaces.' },
          { kind: 'recall', line: 5, prompt: 'Why does deeper processing help?',
            answer: 'Thinking about meaning makes more connections, so the memory lasts longer.' },
        ],
      },
      {
        id: 'L3',
        title: 'Why we forget',
        minutes: 4,
        cards: [
          { kind: 'anim', line: 6, anim: 'curve', title: 'The forgetting curve',
            caption: 'Memory drops fast, then levels off. Every time you test yourself, the next drop is slower. That is why your plan spaces reviews out.' },
          { kind: 'check', line: 8, prompt: 'Your old locker code keeps you from learning the new one. That is...',
            options: ['Proactive interference', 'Retroactive interference'], correct: 0 },
          { kind: 'recall', line: 8, prompt: 'Define retroactive interference.',
            answer: 'New learning gets in the way of remembering older material.' },
          { kind: 'check', line: 7, prompt: 'You remember the first and last items on a list best. That is...',
            options: ['Chunking', 'Serial position effect', 'Testing effect'], correct: 1 },
          { kind: 'recall', line: 6, prompt: 'When does most forgetting happen?',
            answer: 'Soon after learning, in the first hours and days.' },
        ],
      },
      {
        id: 'L4',
        title: 'The testing effect',
        minutes: 3,
        cards: [
          { kind: 'idea', line: 9, title: 'You are doing it right now',
            body: 'Pulling an answer out of your head strengthens it more than reading it again. That is why most of these cards are questions.' },
          { kind: 'check', line: 9, prompt: 'Which study method has the strongest evidence?',
            options: ['Rereading notes', 'Highlighting', 'Practice testing'], correct: 2 },
          { kind: 'recall', line: 9, prompt: 'Why does rereading feel like it works?',
            answer: 'The material feels familiar, but familiar is not the same as being able to recall it.' },
          { kind: 'recall', line: 7, prompt: 'Define primacy and recency.',
            answer: 'Primacy: the first items are remembered well. Recency: the last items are too.' },
        ],
      },
    ],
  },
];

/* --------------------------------------------------------------------------
   THE STUDY GROUP

   Small, and every session has an agenda. Loosely run study groups drift into
   social time; one that meets around a lesson and ten questions does not.
   There is no leaderboard. "Who finished today's lesson" is shown as a count
   with names, not a rank.
-------------------------------------------------------------------------- */

export const STUDY_PEOPLE = {
  ana:    { name: 'Ana',    initial: 'A' },
  jordan: { name: 'Jordan', initial: 'J' },
  priya:  { name: 'Priya',  initial: 'P' },
  sam:    { name: 'Sam',    initial: 'S' },
};

export const STUDY_GROUPS = [
  {
    id: 'sg-bio110',
    name: 'BIO 110 study group',
    course: 'BIO 110',
    sheetId: 'sheet-bio-resp',
    code: 'BIO-4KQ',
    members: ['ana', 'jordan', 'priya', 'sam'],
    finishedToday: ['ana', 'priya'],
    session: {
      day: 'Tonight',
      time: '20:00',
      where: 'Video call, 25 minutes',
      agenda: [
        'Everyone does tonight\'s lesson on their own first',
        'Ten mixed questions together, out loud',
        'Each person explains one thing they got wrong',
      ],
      going: ['ana', 'priya'],
    },
    messages: [
      { who: 'priya',  text: 'The ATP synthase one finally clicked for me. Dam and turbine.', at: -95 },
      { who: 'jordan', text: 'I keep mixing up where glycolysis happens', at: -60 },
      { who: 'ana',    text: 'Cytoplasm! Glycolysis is the only one outside the mitochondria', at: -52 },
    ],
  },
  {
    id: 'sg-psyc101',
    name: 'PSYC 101 exam 2',
    course: 'PSYC 101',
    sheetId: 'sheet-psy-memory',
    code: 'PSY-7TM',
    members: ['sam', 'jordan'],
    finishedToday: ['sam'],
    session: {
      day: 'Thursday',
      time: '18:30',
      where: 'Library room 2B, 30 minutes',
      agenda: [
        'Lesson 3 on your own first',
        'Quiz each other on the six key terms',
      ],
      going: ['sam'],
    },
    messages: [
      { who: 'sam', text: 'Anyone else find proactive vs retroactive confusing?', at: -180 },
    ],
  },
];

/* The cue choices offered when a student commits to a time. The last one is
   the point of the product: it attaches the lesson to the exact moment the
   scroll usually starts, rather than to a clock time the phone will win. */
export const STUDY_CUES = [
  'After dinner',
  'After my last class',
  'On the bus home',
  'When I pick up my phone to scroll',
];

export const STUDY_PLACES = ['At my desk', 'In bed', 'At the library', 'Wherever I am'];

export const STUDY_TIMES = ['17:30', '19:30', '21:00'];

/* ============================================================================
   GOALS AND MASTERY                                          added 2026-11-29

   The design spec is docs/learning-and-mastery-pathways.md in the HabitCrafts
   app repo (Learning pathway, Mastery pathway, goal skills, real-unit points,
   good goals C1 to C7). The example goal lives in the account file.

   An item's `state` is a fixture fact here. In the app it is derived from the
   attempt log: Learning ends after 3 right answers without help in write, say
   and hear and 1 in pick; Mastered after 3 surprise checks right.
     learning  { ticks: { w, s, h, p } }   right answers per format so far
     waiting   { checks }                  surprise checks right, 0 to 2
     mastered  {}
   ========================================================================= */

/* The goal data itself (quests, core skill counts, recommended small goals)
   belongs to an account: prototype/local/accounts.js, git-ignored. Without
   it the Goals tab and the daily lesson are empty. These defaults keep the
   core skills readable for any account. */
export const CORE_SKILLS = [
  { id: 'W', label: 'Words',        base: 0, level: 1, next: 100, nextLabel: 'your first 100 words' },
  { id: 'K', label: 'Kanji',        base: 0, level: 0, next: 50,  nextLabel: 'your first 50 kanji', notStarted: true },
  { id: 'G', label: 'Grammar',      base: 0, level: 1, next: 20,  nextLabel: 'your first 20 patterns' },
  { id: 'L', label: 'Listening',    base: 0, level: 1, next: 10,  nextLabel: 'slow, clear talk' },
  { id: 'C', label: 'Conversation', base: 0, level: 1, next: 10,  nextLabel: 'routine A2 chats' },
];

/* Starter words for "How did it feel?". The learner can add their own. */
export const FEELING_WORDS = ['Nervous', 'Fun', 'Proud', 'Hard', 'Easy', 'Surprised', 'Connected'];
