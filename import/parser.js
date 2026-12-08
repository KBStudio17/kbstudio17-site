// Turns workout text (a pasted program, a web page, a YouTube description, a spreadsheet, OCR from a photo)
// into an Ad Finem plan, with rules only (no AI). Runs in the browser and in Node (for tests).
//
// plan = { name, warmup, days: [{ weekday (0 = Sunday), name, exercises: [{ name, muscle }] }] }

// Same list as the app (src/lib/lifts.ts). Keep the two in step.
export const LIFTS = {
  Chest: ['Bench Press', 'Incline Bench Press', 'Dumbbell Press', 'Incline Dumbbell Press', 'Chest Fly', 'Cable Crossover', 'Dips', 'Push-Ups'],
  Back: ['Deadlift', 'Pull-Ups', 'Lat Pulldown', 'Barbell Row', 'Dumbbell Row', 'Seated Cable Row', 'T-Bar Row'],
  Shoulders: ['Overhead Press', 'Dumbbell Shoulder Press', 'Lateral Raise', 'Front Raise', 'Rear Delt Fly', 'Face Pull', 'Shrugs'],
  Biceps: ['Barbell Curl', 'Dumbbell Curl', 'Hammer Curl', 'Preacher Curl', 'Cable Curl'],
  Triceps: ['Tricep Pushdown', 'Skull Crushers', 'Overhead Tricep Extension', 'Close-Grip Bench Press'],
  Quads: ['Squat', 'Leg Press', 'Hack Squat', 'Lunges', 'Leg Extension', 'Bulgarian Split Squat'],
  Hamstrings: ['Romanian Deadlift', 'Leg Curl', 'Seated Leg Curl', 'Good Morning'],
  Glutes: ['Hip Thrust', 'Glute Bridge', 'Cable Kickback', 'Hip Abduction'],
  Calves: ['Standing Calf Raise', 'Seated Calf Raise'],
  Abs: ['Crunches', 'Hanging Leg Raise', 'Cable Crunch', 'Russian Twist'],
  Cardio: ['Walk', 'Run', 'Hike', 'Bike', 'Row', 'Stairs', 'Swim', 'Elliptical'],
};
export const MUSCLES = Object.keys(LIFTS);
const MUSCLE_OF = Object.fromEntries(MUSCLES.flatMap((m) => LIFTS[m].map((l) => [l, m])));

// ---------- names ----------

const WORD_FIX = {
  db: 'dumbbell', dbs: 'dumbbell', dumbell: 'dumbbell', dumbbells: 'dumbbell', bb: 'barbell', kb: 'kettlebell',
  flyes: 'fly', flies: 'fly', flys: 'fly', flye: 'fly', pec: 'chest', pecs: 'chest', bicep: 'bicep', biceps: 'bicep',
  triceps: 'tricep', tri: 'tricep', tris: 'tricep', ohp: 'overhead press', rdl: 'romanian deadlift', rdls: 'romanian deadlift',
  sldl: 'romanian deadlift', bss: 'bulgarian split squat', ez: 'ez', calves: 'calf', glutes: 'glute', hammies: 'hamstring',
  lats: 'lat', delts: 'delt', abs: 'ab', situps: 'situp', presses: 'press', raises: 'raise', crunches: 'crunch',
  lunges: 'lunge', squats: 'squat', rows: 'row', curls: 'curl', shrugs: 'shrug', dips: 'dip', extensions: 'extension',
  pulldowns: 'pulldown', pushdowns: 'pushdown', deadlifts: 'deadlift', thrusts: 'thrust', bridges: 'bridge',
  kickbacks: 'kickback', twists: 'twist', crushers: 'crusher', pullups: 'pullup', pushups: 'pushup', chinups: 'chinup',
};

/** Lowercase, joined compound words, singular words: "Incline DB Bench Presses" → "incline dumbbell bench press". */
export function norm(s) {
  let t = ` ${String(s).toLowerCase()} `
    .replace(/[’']/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/ pull ?ups? /g, ' pullup ')
    .replace(/ chin ?ups? /g, ' chinup ')
    .replace(/ push ?ups? /g, ' pushup ')
    .replace(/ pull ?downs? /g, ' pulldown ')
    .replace(/ push ?downs? /g, ' pushdown ')
    .replace(/ sit ?ups? /g, ' situp ')
    .replace(/ step ?ups? /g, ' stepup ')
    .replace(/ dead ?lifts? /g, ' deadlift ')
    .replace(/ t ?bar /g, ' tbar ')
    .replace(/ ez ?bar /g, ' ez ')
    .replace(/ close ?grip /g, ' closegrip ')
    .replace(/ cross ?overs? /g, ' crossover ')
    .replace(/ skull ?crushers? /g, ' skull crusher ');
  return t
    .trim()
    .split(/\s+/)
    .map((w) => WORD_FIX[w] ?? (w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w))
    .join(' ')
    .split(' ')
    .filter(Boolean)
    .join(' ');
}

// Other ways people write the built-in lifts (normalized → built-in name). Checked before the looser matching below.
const SYNONYMS = {
  'flat bench': 'Bench Press', 'flat bench press': 'Bench Press', bench: 'Bench Press', 'chest press': 'Dumbbell Press',
  'barbell bench press': 'Bench Press', 'flat barbell bench press': 'Bench Press', 'bench press barbell': 'Bench Press',
  'incline press': 'Incline Bench Press', 'incline barbell press': 'Incline Bench Press', 'incline bench': 'Incline Bench Press',
  'dumbbell bench press': 'Dumbbell Press', 'flat dumbbell press': 'Dumbbell Press', 'flat dumbbell bench press': 'Dumbbell Press', 'dumbbell chest press': 'Dumbbell Press',
  'incline dumbbell bench press': 'Incline Dumbbell Press', 'incline dumbbell bench': 'Incline Dumbbell Press',
  'chest fly': 'Chest Fly', 'dumbbell fly': 'Chest Fly', 'pec deck': 'Chest Fly', 'pec fly': 'Chest Fly', 'machine fly': 'Chest Fly',
  'cable fly': 'Cable Crossover', 'cable chest fly': 'Cable Crossover',
  'chest dip': 'Dips', dip: 'Dips', 'parallel bar dip': 'Dips', pushup: 'Push-Ups', 'press up': 'Push-Ups',
  'conventional deadlift': 'Deadlift', 'barbell deadlift': 'Deadlift',
  pullup: 'Pull-Ups', chinup: 'Pull-Ups', 'wide grip pullup': 'Pull-Ups', 'lat pulldown': 'Lat Pulldown', pulldown: 'Lat Pulldown', 'wide grip lat pulldown': 'Lat Pulldown',
  'bent over row': 'Barbell Row', 'bent over barbell row': 'Barbell Row', 'barbell bent over row': 'Barbell Row', 'pendlay row': 'Barbell Row',
  'one arm dumbbell row': 'Dumbbell Row', 'single arm dumbbell row': 'Dumbbell Row',
  'cable row': 'Seated Cable Row', 'seated row': 'Seated Cable Row', 'low row': 'Seated Cable Row', 'tbar row': 'T-Bar Row',
  'overhead press': 'Overhead Press', 'military press': 'Overhead Press', 'standing overhead press': 'Overhead Press', 'barbell overhead press': 'Overhead Press', 'shoulder press': 'Overhead Press', 'barbell shoulder press': 'Overhead Press',
  'seated dumbbell press': 'Dumbbell Shoulder Press', 'seated dumbbell shoulder press': 'Dumbbell Shoulder Press', 'dumbbell overhead press': 'Dumbbell Shoulder Press', 'arnold press': 'Dumbbell Shoulder Press',
  'side raise': 'Lateral Raise', 'side lateral raise': 'Lateral Raise', 'dumbbell lateral raise': 'Lateral Raise', 'cable lateral raise': 'Lateral Raise',
  'rear delt raise': 'Rear Delt Fly', 'reverse fly': 'Rear Delt Fly', 'reverse pec deck': 'Rear Delt Fly', 'rear delt fly': 'Rear Delt Fly',
  'face pull': 'Face Pull', shrug: 'Shrugs', 'barbell shrug': 'Shrugs', 'dumbbell shrug': 'Shrugs',
  curl: 'Dumbbell Curl', 'bicep curl': 'Dumbbell Curl', 'dumbbell bicep curl': 'Dumbbell Curl', 'barbell bicep curl': 'Barbell Curl', 'straight bar curl': 'Barbell Curl',
  'hammer curl': 'Hammer Curl', 'preacher curl': 'Preacher Curl', 'cable bicep curl': 'Cable Curl',
  'tricep pushdown': 'Tricep Pushdown', 'rope pushdown': 'Tricep Pushdown', 'tricep rope pushdown': 'Tricep Pushdown', 'cable pushdown': 'Tricep Pushdown', 'tricep extension cable': 'Tricep Pushdown', pushdown: 'Tricep Pushdown',
  'skull crusher': 'Skull Crushers', 'lying tricep extension': 'Skull Crushers', 'ez skull crusher': 'Skull Crushers',
  'overhead tricep extension': 'Overhead Tricep Extension', 'overhead extension': 'Overhead Tricep Extension', 'french press': 'Overhead Tricep Extension',
  'closegrip bench press': 'Close-Grip Bench Press', 'closegrip bench': 'Close-Grip Bench Press', 'closegrip press': 'Close-Grip Bench Press',
  squat: 'Squat', 'back squat': 'Squat', 'barbell squat': 'Squat', 'barbell back squat': 'Squat', 'high bar squat': 'Squat', 'low bar squat': 'Squat',
  'leg press': 'Leg Press', 'hack squat': 'Hack Squat', lunge: 'Lunges', 'dumbbell lunge': 'Lunges', 'reverse lunge': 'Lunges', 'barbell lunge': 'Lunges',
  'leg extension': 'Leg Extension', 'quad extension': 'Leg Extension', 'split squat': 'Bulgarian Split Squat', 'bulgarian split squat': 'Bulgarian Split Squat', 'rear foot elevated split squat': 'Bulgarian Split Squat',
  'romanian deadlift': 'Romanian Deadlift', 'stiff leg deadlift': 'Romanian Deadlift', 'dumbbell romanian deadlift': 'Romanian Deadlift',
  'leg curl': 'Leg Curl', 'lying leg curl': 'Leg Curl', 'hamstring curl': 'Leg Curl', 'seated leg curl': 'Seated Leg Curl', 'seated hamstring curl': 'Seated Leg Curl', 'good morning': 'Good Morning',
  'hip thrust': 'Hip Thrust', 'barbell hip thrust': 'Hip Thrust', 'glute bridge': 'Glute Bridge', 'cable kickback': 'Cable Kickback', 'glute kickback': 'Cable Kickback', 'hip abduction': 'Hip Abduction', 'abductor': 'Hip Abduction',
  'calf raise': 'Standing Calf Raise', 'standing calf raise': 'Standing Calf Raise', 'seated calf raise': 'Seated Calf Raise',
  crunch: 'Crunches', 'ab crunch': 'Crunches', 'hanging leg raise': 'Hanging Leg Raise', 'hanging knee raise': 'Hanging Leg Raise', 'cable crunch': 'Cable Crunch', 'kneeling cable crunch': 'Cable Crunch', 'russian twist': 'Russian Twist',
};

const CARDIO = [
  [/\b(rowing|rower|row machine|rowing machine|erg|concept ?2)\b/, 'Row'],
  [/\b(treadmill|run|running|jog|jogging|sprint|sprints)\b/, 'Run'],
  [/\b(bike|biking|cycling|cycle|spin|assault bike|air ?bike|peloton)\b/, 'Bike'],
  [/\b(stair ?master|stair ?climber|stairs|step mill|stepmill)\b/, 'Stairs'],
  [/\b(elliptical|cross ?trainer)\b/, 'Elliptical'],
  [/\b(swim|swimming)\b/, 'Swim'],
  [/\b(hike|hiking|ruck|rucking)\b/, 'Hike'],
  [/\b(walk|walking|incline walk)\b/, 'Walk'],
];

const BUILT_IN = Object.keys(MUSCLE_OF).map((name) => ({ name, tokens: norm(name).split(' ') }));
// Words that may be left off or added without changing the lift.
const EXTRA_OK = new Set(['seated', 'standing', 'flat', 'barbell', 'regular', 'standard', 'conventional', 'back', 'weighted', 'rope', 'straight', 'bar', 'machine', 'dumbbell', 'cable', 'the', 'with', 'and', 'exercise', 'heavy', 'light', 'strict', 'wide', 'grip', 'v', 'neutral']);
const MISSING_OK = new Set(['seated', 'standing', 'tricep', 'lat']);

/** The built-in lift this name means, or null. */
export function matchLift(name) {
  const n = norm(name);
  if (!n) return null;
  if (SYNONYMS[n]) return SYNONYMS[n];
  const exact = BUILT_IN.find((b) => b.tokens.join(' ') === n);
  if (exact) return exact.name;
  const words = n.split(' ');
  let best = null;
  for (const b of BUILT_IN) {
    const extra = words.filter((w) => !b.tokens.includes(w));
    const missing = b.tokens.filter((w) => !words.includes(w));
    if (missing.length === b.tokens.length) continue;
    if (!extra.every((w) => EXTRA_OK.has(w)) || !missing.every((w) => MISSING_OK.has(w))) continue;
    // "Dumbbell Row" must not become "Barbell Row" and vice versa.
    if ((words.includes('dumbbell') && b.tokens.includes('barbell')) || (words.includes('barbell') && b.tokens.includes('dumbbell'))) continue;
    const score = extra.length + missing.length * 2;
    if (!best || score < best.score) best = { name: b.name, score };
  }
  return best?.name ?? null;
}

const has = (n, re) => re.test(` ${n} `);

/** Muscle group for an exercise the app doesn't have, from the words in its name. */
export function guessMuscle(name) {
  const n = norm(name);
  const rules = [
    [/ calf /, 'Calves'],
    [/ (hamstring|leg curl|romanian|nordic|good morning|glute ham) /, 'Hamstrings'],
    [/ (glute|hip thrust|abduct|frog pump|donkey kick) /, 'Glutes'],
    [/ (tricep|skull|pushdown|closegrip|jm press|kickback tricep|kick out|kickout) /, 'Triceps'],
    [/ (squat|leg press|lunge|leg extension|stepup|quad|sissy|split squat|wall sit) /, 'Quads'],
    [/ (curl|bicep) /, 'Biceps'],
    [/ (lateral|delt|shoulder|overhead|military|arnold|upright row|face pull|shrug|landmine press|y raise|front raise) /, 'Shoulders'],
    [/ (row|pulldown|pullup|chinup|lat|pullover|deadlift|back extension|hyperextension|rack pull|inverted row|muscle up) /, 'Back'],
    [/ (chest|bench|fly|crossover|pushup|dip|incline|decline|svend|floor press) /, 'Chest'],
    [/ (ab|crunch|plank|situp|leg raise|knee raise|core|oblique|twist|rollout|hollow|dead bug|pallof|woodchop|v up|flutter|mountain climber|side bend|toes to bar|l sit|bicycle) /, 'Abs'],
    [/ (kickback) /, 'Glutes'],
    [/ raise /, 'Shoulders'],
    [/ (press|push) /, 'Chest'],
    [/ (pull) /, 'Back'],
  ];
  for (const [re, m] of rules) if (has(n, re)) return m;
  return null;
}

// Words that mark a line as an exercise even without sets and reps.
const LIFT_WORD = /\b(press|curl|row|squat|deadlift|raise|fly|flye|flies|extension|pulldown|pushdown|pull-?ups?|chin-?ups?|push-?ups?|dips?|lunges?|shrugs?|crunch(es)?|plank|thrusts?|bridge|kickbacks?|pullover|crossover|face pull|carry|step-?ups?|sit-?ups?|rollout|swing|clean|snatch|jerk|burpees?|twist|calf|leg raise)\b/i;

// ---------- lines ----------

const WEEKDAYS = [
  [0, /^(sun|sunday)$/], [1, /^(mon|monday)$/], [2, /^(tue|tues|tuesday)$/], [3, /^(wed|weds|wednesday)$/],
  [4, /^(thu|thur|thurs|thursday)$/], [5, /^(fri|friday)$/], [6, /^(sat|saturday)$/],
];
const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const SPLIT_WORD = /\b(push|pull|legs?|upper|lower|full[ -]?body|total[ -]?body|chest|back|arms|shoulders|glutes|core|power|hypertrophy|strength|conditioning|posterior|anterior|torso|cardio|recovery)\b/i;
const REST_WORD = /^(rest|off|recovery|rest day|day off|active recovery|rest\/recovery)$/i;
const RULE_WORD = /\b(rest(ing)? (for |about )?\d|\d+\s*(-\s*\d+\s*)?(sec|secs|seconds|min|mins|minutes) (of )?rest|between sets|rpe|rir|reps? in reserve|(short of|to|until) failure|tempo|warm[- ]?up|add (weight|\d)|increase the (weight|load)|deload|superset)\b/i;
// Sentence words: a line with these is prose, not an exercise name.
const PROSE_FIRST = /^(a|an|the|for|but|as|take|examples?|this|these|that|those|if|when|to|and|or|so|you|your|in|on|with|while|also|then|it|its|we|our|i|my|of|by|from|use|using|do|try|keep|make|here|there|what|why|how|want|get|best|most|some|each|every|many|both|after|before|between|because|which|who|perform|start|finish|alternatively|instead|plus)\b/i;
const PROSE_WORD = /\b(in the|of the|on the|for the|to the|yourself|apply|you|your|youll|youre|is|are|was|were|will|can|should|would|could|works?|hits?|includes?|also|helps?|targets?|builds?|allows?|means|which|that|this|these|than|because|focus on|at|into|it|we|our)\b/i;
const SPLIT_ONLY = /^(push|pull|legs?|upper|lower|full ?body|chest|back|arms|shoulders|core|cardio|rest)([\s/&+,-]+(push|pull|legs?|upper|lower|full ?body|chest|back|arms|shoulders|core|cardio|rest))*$/i;

/** Sets × reps in a line: "4x8-10", "3 sets of 12", "4 × 8", "3 sets x 10 reps", "30 min". */
const SCHEME = [
  /(\d+)\s*(?:sets?)?\s*[x×*]\s*(\d+\s*(?:[-–]|to)\s*\d+|\d+|max|amrap|failure|f)\s*(?:reps?)?(?:\s*(?:each|per)\s*(?:side|leg|arm))?/i,
  /(\d+)\s*sets?\s*(?:of|,|:|x)?\s*(\d+\s*(?:[-–]|to)\s*\d+|\d+|max|amrap)\s*(?:reps?)?/i,
  /sets?\s*[:=]?\s*(\d+)[\s,;|]+reps?\s*[:=]?\s*(\d+\s*(?:[-–]|to)\s*\d+|\d+|max|amrap)/i,
];
const MINUTES = /(\d+\s*(?:[-–]\s*\d+)?)\s*(?:min|mins|minutes)\b/i;

function readScheme(line) {
  for (const re of SCHEME) {
    const m = line.match(re);
    if (m) return { text: m[0], sets: m[1], reps: m[2].replace(/\s*(to|–)\s*/g, '-').replace(/\s+/g, '').toLowerCase() };
  }
  const min = line.match(MINUTES);
  if (min) return { text: min[0], minutes: min[1].replace(/\s+/g, '') };
  return null;
}

const clean = (s) => s.replace(/\s+/g, ' ').trim();
const titleCase = (s) =>
  s
    .toLowerCase()
    .replace(/(^|[\s(/-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
    .replace(/\b(Db|Bb|Ez|Rdl|Ohp|Kb|Tbar|Trx)\b/g, (w) => w.toUpperCase());

/** "1. ", "- ", "•", "A1)", "0:45", "(00:45)", emoji → gone. */
function stripLead(line) {
  return line
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}➡️⬅️✔️➢►▶•●◦▪■□✓✔→·]/gu, ' ')
    .replace(/^\s*\(?\d{1,2}:\d{2}(?::\d{2})?\)?\s*[-–—:|]?\s*/, '')
    .replace(/\s*[-–—:|(]?\s*\d{1,2}:\d{2}(?::\d{2})?\)?\s*$/, '')
    .replace(/^\s*(?:[-–—*+>]|\(?[a-z]?\d{1,2}\s*[.):]+\s*\)?|[a-z][.)])\s*(?=[a-z])/i, '')
    .replace(/^\s*(?:exercise|movement)\s*\d*\s*[:.-]\s*/i, '');
}

/** Day header → { weekday?, name, rest } or null. */
function readHeader(raw) {
  let line = clean(stripLead(raw)).replace(/[:.\-–—]+$/, '');
  if (!line || line.length > 60 || readScheme(line) || /[?!]$/.test(line)) return null;
  if ((line.match(/\(/g) || []).length > (line.match(/\)/g) || []).length) line += ')';
  const words = line.split(/\s+/);
  if (words.length > 7) return null;

  // "Monday", "Monday - Chest/Push", "Mon: Legs", "Monday (Upper)"
  const first = words[0].toLowerCase().replace(/[^a-z]/g, '');
  const wd = WEEKDAYS.find(([, re]) => re.test(first));
  if (wd) {
    const rest = clean(line.slice(words[0].length).replace(/^[\s:–—\-|,]+/, '').replace(/^\((.*)\)$/, '$1'));
    if (rest && /^(and|&|or|through|to)\b/i.test(rest)) return null;
    return { weekday: wd[0], name: rest, rest: REST_WORD.test(rest) };
  }

  // "Day 1", "Day One: Upper", "Workout A", "Week 1 Day 2 - Push", "Session 3"
  const dayN = line.match(/^(?:week\s*\d+\s*[,:-]?\s*)?(day|workout|session)\s*(\d+|[a-d]|one|two|three|four|five|six|seven)\b\s*[:\-–—|]?\s*(.*)$/i);
  if (dayN) {
    const label = clean(dayN[3]).replace(/^\((.*)\)$/, '$1');
    if (label && LIFT_WORD.test(label) && !SPLIT_WORD.test(label)) return null;
    return { name: label || `${titleCase(dayN[1])} ${dayN[2].length === 1 ? dayN[2].toUpperCase() : NUM_WORDS[dayN[2].toLowerCase()] ?? dayN[2]}`, rest: REST_WORD.test(label) };
  }

  if (REST_WORD.test(line)) return null;
  // "Push Day", "Upper Body A", "LEGS", "Chest & Triceps:"
  if (words.length <= 5 && SPLIT_WORD.test(line) && !LIFT_WORD.test(line) && !matchLift(line)) {
    const endsColon = /[:]\s*$/.test(raw.trim());
    const shouty = line === line.toUpperCase() && /[A-Z]/.test(line);
    const dayWord = /\bday\b|\b[a-b]$/i.test(line) || /\b(body|split)\b/i.test(line);
    if (endsColon || shouty || dayWord || words.length <= 3) return { name: titleCase(line.replace(/\s*day$/i, '')), rest: false };
  }
  return null;
}

/** Exercise line → { name, muscle, scheme } or null. */
function readExercise(raw) {
  let line = clean(stripLead(raw));
  if (!line || line.length > 140 || /^https?:\/\//i.test(line) || /[@#]\w/.test(line)) return null;
  const scheme = readScheme(line);
  // Name = the text before sets/reps, a dash, a colon or a bracket.
  let name = scheme ? line.slice(0, line.indexOf(scheme.text)) : line;
  if (scheme && name.replace(/[^a-z]/gi, '').length < 3) name = line.slice(line.indexOf(scheme.text) + scheme.text.length); // "3x10 Squats"
  name = clean(
    name
      .split(/\s[-–—|]\s|:\s|\(|\[|,|\s@\s/)[0]
      .replace(/\b(\d+\s*(sets?|reps?|rounds?)|sets?|reps?)\b.*$/i, '')
      .replace(/\b(to|until|till) failure\b|\bamrap\b|\bmax reps\b/gi, '')
      .replace(/\s+[x×]\s*\d+.*$/i, '')
      .replace(/\s+\d+(\.\d+)?\s*(%|kg|lbs?|rm|rep max)?(\s.*)?$/i, '')
      .replace(/\s+(feeder|warm-?up|working|top|back-?off|drop|heavy|light|burnout|failure|for (chest|back|delts|shoulders|arms|legs|triceps|biceps|quads|glutes|hamstrings|abs))\b.*$/i, '')
      .replace(/[*_~"]/g, ''),
  ).replace(/[\s:;,.\-–]+$/, '');
  if (!name || name.length < 3 || name.split(' ').length > 7 || /\d:\d\d|\d(am|pm)\b/i.test(name)) return null;
  if (/^(rest|note|notes|tip|tips|warm ?up|cool ?down|finisher|optional|superset|circuit|instructions?|sets?|reps?|weight|load|exercise|week \d+)$/i.test(name)) return null;

  if (SPLIT_ONLY.test(name)) return null;
  const lift = matchLift(name);
  const nn = norm(name);
  if (!lift && (PROSE_FIRST.test(name) || PROSE_WORD.test(name.replace(/\s+at\s+\d.*$/i, '')))) return null;
  // A lift word (lunge, press…) means it isn't cardio, even with "walking" in front.
  const cardio = (!lift || lift === 'Row') && !LIFT_WORD.test(nn.replace(/\brow\b/g, '')) ? CARDIO.find(([re]) => re.test(nn)) : null;
  const barbellish = /\b(barbell|dumbbell|cable|bent|seated|upright|tbar|chest supported|pendlay|inverted|single arm|one arm|landmine)\b/.test(nn);
  if (cardio && !(cardio[1] === 'Row' && barbellish && !/machine|rowing|rower|erg/.test(nn))) {
    return { name: cardio[1], muscle: 'Cardio', scheme };
  }
  if (lift) return { name: lift, muscle: MUSCLE_OF[lift], scheme };
  const muscle = guessMuscle(name);
  if (!muscle) return null;
  if (!scheme && !LIFT_WORD.test(nn)) return null;
  return { name: titleCase(name), muscle, scheme };
}

const DEFAULT_DAYS = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 0] };

/** Turns text (and an optional title, e.g. a web page's) into a plan. */
export function parseWorkout(text, title = '') {
  const lines = tableToLines(String(text))
    .replace(/\r/g, '')
    .replace(/[×✕]/g, 'x')
    .split(/\n|\s{3,}|\t(?=\D)/)
    .flatMap((l) => (l.length > 160 ? l.split(/(?<=[.!?])\s+/).map((x) => ({ x, prose: true })) : [{ x: l, prose: false }]))
    .map((l) => ({ ...l, x: l.x.replace(/\u00a0/g, ' ').trim() }))
    .filter((l) => l.x);

  const days = [];
  const notes = [];
  const schemes = [];
  let current = null;
  let planName = '';
  let skipping = false; // inside a rest day
  let stopped = false; // reached week 2 of a multi-week program

  for (const { x: raw, prose } of lines) {
    if (stopped) break;
    const plain = clean(stripLead(raw));
    if (/^week\s*(\d+|two|2)\b/i.test(plain) && !/^week\s*(1|one)\b/i.test(plain) && days.some((d) => d.exercises.length)) {
      stopped = true;
      notes.unshift('First week of the program.');
      break;
    }
    const header = prose ? null : readHeader(raw);
    if (header) {
      skipping = header.rest;
      if (!header.rest) {
        current = { weekday: header.weekday, name: header.name, exercises: [] };
        days.push(current);
      }
      continue;
    }
    const ex = prose && !readScheme(raw) ? null : readExercise(raw);
    if (ex) {
      if (skipping) continue;
      if (!current) {
        current = { weekday: undefined, name: '', exercises: [] };
        days.push(current);
      }
      if (!current.exercises.some((e) => e.name === ex.name)) {
        current.exercises.push({ name: ex.name, muscle: ex.muscle });
        if (ex.scheme) schemes.push(`${ex.name} ${ex.scheme.minutes ? `${ex.scheme.minutes} min` : `${ex.scheme.sets}×${ex.scheme.reps}`}`);
      }
      continue;
    }
    if (!planName && !days.length && plain.length >= 3 && plain.length <= 60 && !/^https?:/i.test(plain) && plain.split(' ').length <= 9) {
      planName = plain.replace(/[:.]+$/, '');
      continue;
    }
    if (RULE_WORD.test(plain) && plain.length <= 140 && !/\b(et al|study|studies|research|meta-analysis|journal|according to)\b|\|/i.test(plain) && !/https?:|subscribe|instagram|patreon|discount|code\b|affiliate|sponsor|\blink\b|merch|app\b/i.test(plain)) {
      notes.push(plain.replace(/^[^a-z0-9]+/i, '').replace(/^(notes?|tips?|rules?)\s*:\s*/i, ''));
    }
  }

  const seenNames = new Set();
  const biggest = Math.max(0, ...days.map((d) => d.exercises.length));
  const dayKey = (d) => norm(d.name).replace(/\b(focus|day|workout|session)\b/g, '').replace(/\s+/g, ' ').trim();
  // Days with the same name are one day repeated (a summary table, a recap): keep the first real copy
  // (3+ exercises), or else the fullest one.
  const fullest = new Map();
  for (const d of days) {
    const k = dayKey(d);
    if (!k) continue;
    const had = fullest.get(k);
    if (!had || (had.exercises.length < 3 && d.exercises.length > had.exercises.length)) fullest.set(k, d);
  }
  const kept = days.filter((d) => {
    if (!d.exercises.length) return false;
    const key = dayKey(d);
    if (key && fullest.get(key) !== d) return false;
    // A program that names its weekdays is otherwise taken as written (the same workout twice a week is real).
    if (d.weekday !== undefined) return true;
    // Otherwise skip stray one-line sections and exact repeats.
    if (biggest >= 4 && d.exercises.length < 2) return false;
    const sig = d.exercises.map((e) => e.name).join('|');
    if (seenNames.has(sig)) return false;
    seenNames.add(sig);
    return true;
  });
  // Weekdays: keep the ones the program names; spread "Day 1, Day 2…" across the week.
  const named = kept.filter((d) => d.weekday !== undefined);
  const used = new Set();
  for (const d of named) {
    if (used.has(d.weekday)) d.weekday = undefined;
    else used.add(d.weekday);
  }
  const unnamed = kept.filter((d) => d.weekday === undefined);
  if (unnamed.length) {
    const wanted = named.length ? [] : DEFAULT_DAYS[Math.min(unnamed.length, 7)] ?? [];
    const free = [...wanted, 1, 2, 3, 4, 5, 6, 0].filter((w, i, a) => !used.has(w) && a.indexOf(w) === i);
    unnamed.forEach((d, i) => (d.weekday = free[i]));
  }
  const out = kept.filter((d) => d.weekday !== undefined).slice(0, 7);
  out.sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7));
  for (const d of out) {
    // Too long for the app: drop bracketed parts first ("Upper A (strength-focused…)" → "Upper A").
    if (d.name.length > 30) d.name = clean(d.name.replace(/\s*[(\[].*?([)\]]|$)/g, ''));
    d.name = d.name.slice(0, 30).trim();
    d.exercises = d.exercises.slice(0, 40);
  }

  // The note: the program's rules, then sets × reps while there's room (the app keeps 500 characters).
  let warmup = '';
  for (const raw of [...new Set(notes)]) {
    const n = /[.!?]$/.test(raw) ? raw : `${raw}.`;
    if ((warmup + ' ' + n).trim().length <= 500) warmup = (warmup + ' ' + n).trim();
  }
  if (schemes.length) {
    let list = '';
    for (const s of [...new Set(schemes)]) {
      const next = list ? `${list}, ${s}` : `Sets × reps: ${s}`;
      if ((warmup + (warmup ? ' ' : '') + next + '.').length > 500) break;
      list = next;
    }
    if (list) warmup = (warmup ? `${warmup} ` : '') + `${list}.`;
  }

  // A long page title ("4-Day Upper Lower Split: The Full Plan for…") keeps its first part.
  let cleanTitle = title.replace(/\s*[-|–]\s*(YouTube|[^-|–]*\.(com|net|org)).*$/i, '').trim();
  if (cleanTitle.length > 32) cleanTitle = cleanTitle.split(/\s*[:|–—]\s*|\s+-\s+/)[0].trim();
  if (cleanTitle.length > 32) cleanTitle = cleanTitle.replace(/\s*[(\[].*?[)\]]/g, '').trim();
  const name = (cleanTitle || planName || (out.length === 1 && out[0].name) || 'Imported workout').replace(/\s*[-|–]\s*(YouTube|[^-|–]*\.(com|net|org)).*$/i, '').slice(0, 60).trim();
  return { name: name || 'Imported workout', warmup, days: out };
}

// ---------- tables (CSV from spreadsheets, pasted tables) ----------

const DAY_COL = /^(day|weekday|session|workout|day of week)$/i;
const EX_COL = /^(exercise|exercises|movement|lift|name|exercise name)$/i;
const SETS_COL = /^(sets?|# ?sets)$/i;
const REPS_COL = /^(reps?|rep range|# ?reps|duration|time)$/i;

/** Rows like "Monday,Squat,5,5" or "Squat | 3 | 10" → "Monday" headers and "Squat 5x5" lines. Other lines pass through. */
function tableToLines(text) {
  const out = [];
  let cols = null;
  let lastDay = null;
  for (const line of text.split(/\r?\n/)) {
    const sep = line.includes('\t') ? '\t' : (line.match(/\|/g) || []).length >= 2 ? '|' : (line.match(/,/g) || []).length >= 2 ? ',' : null;
    const cells = sep ? line.split(sep).map((c) => c.trim().replace(/^"|"$/g, '')).filter((c, i, a) => c || (i > 0 && i < a.length - 1)) : [];
    const tabular = cells.length >= 2 && cells.every((c) => c.length <= 48);
    if (!tabular) {
      out.push(line);
      continue;
    }
    if (cells.some((c) => EX_COL.test(c)) && cells.some((c) => SETS_COL.test(c) || REPS_COL.test(c) || DAY_COL.test(c))) {
      cols = { day: cells.findIndex((c) => DAY_COL.test(c)), ex: cells.findIndex((c) => EX_COL.test(c)), sets: cells.findIndex((c) => SETS_COL.test(c)), reps: cells.findIndex((c) => REPS_COL.test(c)) };
      continue;
    }
    if (!cells.some((c) => /\d/.test(c)) && !cols) {
      out.push(line);
      continue;
    }
    let day = cols && cols.day >= 0 ? cells[cols.day] : cells.find((c) => readHeader(c) && !/\d\s*$/.test(c) && WEEKDAYS.some(([, re]) => re.test(c.toLowerCase().split(/\W/)[0])));
    let name = cols && cols.ex >= 0 ? cells[cols.ex] : cells.find((c) => c !== day && /[a-z]{3}/i.test(c) && !/^(sets?|reps?)$/i.test(c));
    const nums = cells.filter((c) => c !== day && c !== name && /^\s*\d/.test(c));
    const sets = cols && cols.sets >= 0 ? cells[cols.sets] : nums[0];
    const reps = cols && cols.reps >= 0 ? cells[cols.reps] : nums[1];
    if (day && day !== lastDay) {
      out.push(`${day}:`);
      lastDay = day;
    }
    if (name) out.push(`${name}${sets && reps ? ` ${sets}x${reps}` : reps ? ` ${reps}` : ''}`);
  }
  return out.join('\n');
}

// ---------- JSON programs ----------

/** Flattens a JSON workout (any shape) into lines the parser reads: day headers, "Exercise 3x10", rule lines. */
export function jsonToText(value) {
  const lines = [];
  const str = (v) => (v === null || v === undefined ? '' : String(v));
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === 'object') {
      const day = v.day ?? v.weekday ?? v.dayOfWeek;
      const exName = v.exercise ?? v.movement ?? v.lift ?? (v.sets !== undefined || v.reps !== undefined || v.duration !== undefined ? v.name : undefined);
      if (day !== undefined) lines.push(`${str(day)}${v.name || v.title || v.focus ? ` - ${str(v.name ?? v.title ?? v.focus)}` : ''}`);
      else if (exName !== undefined) {
        const reps = str(v.reps ?? v.duration);
        const scheme = v.sets !== undefined && reps ? (/min/i.test(reps) ? ` ${reps}` : ` ${v.sets}x${reps}`) : reps ? ` ${reps}` : '';
        lines.push(`${str(exName)}${scheme}`);
      } else if ((v.name || v.title) && !lines.length) lines.push(str(v.name ?? v.title));
      for (const [k, child] of Object.entries(v)) {
        if (['day', 'weekday', 'dayOfWeek', 'name', 'title', 'focus', 'exercise', 'movement', 'lift', 'sets', 'reps', 'duration'].includes(k)) continue;
        if (typeof child === 'string' && /^(goal|schedule|notes?|rules?|rest|description|tips?)$/i.test(k)) lines.push(`Note: ${child}`);
        else if (Array.isArray(child) && /^(rules?|notes?|tips?|guidelines?)$/i.test(k)) child.forEach((c) => lines.push(`Note: ${c}`));
        else walk(child);
      }
      return;
    }
    if (typeof v === 'string') lines.push(v);
  };
  walk(value);
  return lines.join('\n');
}

// ---------- the link (same format the app writes in src/lib/share.ts) ----------

export function shareLink(plan) {
  const d = {};
  const dn = {};
  for (const day of plan.days) {
    const list = day.exercises.filter((e) => e.name.trim()).map((e) => [e.name.trim().slice(0, 60), e.muscle]);
    if (!list.length) continue;
    d[day.weekday] = list;
    if (day.name.trim()) dn[day.weekday] = day.name.trim().slice(0, 30);
  }
  const packed = { v: 1, n: plan.name.trim().slice(0, 60) || 'Imported workout', w: plan.warmup.trim().slice(0, 500), d, ...(Object.keys(dn).length ? { dn } : {}) };
  // Parentheses and quotes are encoded too, so Messages doesn't cut the link short.
  return 'https://www.kbstudio17.com/w#' + encodeURIComponent(JSON.stringify(packed)).replace(/[()'!*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}
