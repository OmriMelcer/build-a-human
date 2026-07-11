// data.js — static configuration for BUILD-A-HUMAN.
// Plain globals (no ES modules): loaded via <script src="data.js"> before app.js.
// All Hebrew copy is transcribed verbatim from ex3/.planning/build-a-human.md §3–§4.

// ATTRIBUTES: the six life attributes, in spec §3 table order (top to bottom in the DOM).
// key matches the .attr-row[data-attr] value used throughout the markup.
//
// max=40 (not the original spec's 20): with a fixed 100-point budget spent
// across exactly 6 attributes (avg ~16.7 each), a cap of 20 left almost no
// headroom above the average, forcing nearly every valid full-spend board
// to sit 4-6 attributes near the cap simultaneously. That made the G combo
// (charisma>=15 AND ego>=15) fire on ~69% of random valid boards (measured)
// and made the OVR formula (calibrated for a 0-20 range) swing wildly.
// Raising the cap to 40 keeps the same 100-point budget/narrative but gives
// attributes real room to be genuinely low OR genuinely high, so single-
// dominant builds (results A-F) become naturally reachable and G becomes a
// deliberate high-investment combo instead of an accident. See RESULTS'
// rule.threshold values below and app.js's humanityScore(), both rescaled
// to match.
const ATTRIBUTES = [
  { key: "anxiety", label: "חרדה", baseline: 5, max: 40 },
  { key: "charisma", label: "כריזמה", baseline: 5, max: 40 },
  { key: "commonSense", label: "היגיון בריא", baseline: 5, max: 40 },
  { key: "ego", label: "אגו", baseline: 5, max: 40 },
  { key: "chill", label: "צ'יל", baseline: 5, max: 40 },
  { key: "mainChar", label: "יכולות חברתיות", baseline: 5, max: 40 },
];

// RESULTS: the 8 famous-person archetypes from spec §4.
// Shape / how app.js's selectResult() should consume `rule`:
//   - rule.kind === "combo"    -> match when ALL attrs in rule.attrs are >= rule.threshold
//                                 (checked first, per spec precedence G -> H -> A-F)
//   - rule.kind === "balanced" -> match when NO attribute is >= rule.threshold (checked second)
//   - rule.kind === "dominant" -> match when rule.attr is the single highest attribute;
//                                 tie-break precedence (highest priority first) is:
//                                 anxiety > ego > mainChar > charisma > commonSense > chill
//                                 (encoded separately by app.js as attribute evaluation order,
//                                 not duplicated per-result here)
const RESULTS = [
  {
    id: "A",
    portrait: "confused_scientist.png",
    title: "בנית: וודי־אלן־ופל",
    copy: "מזל טוב, יצרת גאון עצבני. הוא ינתח את עצמו למוות אבל יכתוב על זה משהו מבריק. אל תשאלו אותו מה השעה — הוא כבר בפאניקה מ־2019.",
    rule: { kind: "dominant", attr: "anxiety" },
  },
  {
    id: "B",
    portrait: "tech-bilioner.png",
    title: "בנית: אילון־מאסק־יש",
    copy: "יש לך חזון, מיליארד עוקבים ואפס בושה. תשגר רקטה, תריב באינטרנט, ותקרא לזה 'חדשנות'. אנחנו לא בטוחים שאתה בסדר אבל אתה בהחלט מעניין.",
    rule: { kind: "dominant", attr: "ego" },
  },
  {
    id: "C",
    portrait: "diva.png",
    title: "בנית: דמות־ראשית־על",
    copy: "העולם הוא סרט ואתה הכוכב. כל בית קפה זה סט צילום, כל פרידה זה אלבום קונספט. אין תפקידי משנה בחיים שלך — רק סטטיסטים.",
    rule: { kind: "dominant", attr: "mainChar" },
  },
  {
    id: "D",
    portrait: "talkshowhost.png",
    title: "בנית: אופרה־למחצה",
    copy: "אתה נכנס לחדר וכולם מרגישים נראים. תמכור לאמא שלך את הסלון של עצמה ותצא מזה עם חיבוק. את/ה מנהיג/ה — או לפחות מנחה תוכנית בוקר מעולה.",
    rule: { kind: "dominant", attr: "charisma" },
  },
  {
    id: "E",
    portrait: "cardigan_tea.png",
    title: "בנית: המבוגר־האחראי",
    copy: "שיעמום? לא. יציבות. אתה האדם שכולם מתקשרים אליו ב־2 בלילה, זה שקורא את החוזה עד הסוף. משעמם? כן. תינצל מ־90% מהבלגן בחיים? גם כן.",
    rule: { kind: "dominant", attr: "commonSense" },
  },
  {
    id: "F",
    portrait: "chilled.png",
    title: "בנית: זן־מאסטר־בטלן",
    copy: "כלום לא מזיז אותך. לא דדליינים, לא פרידות, לא סוף העולם. אתה כבר שם עם ביר ביד. אולי לא תשנה את העולם, אבל בהחלט תשרוד אותו רגוע.",
    rule: { kind: "dominant", attr: "chill" },
  },
  {
    id: "G",
    portrait: "politician.png",
    title: "בנית: כוכב־על אבל בעייתי",
    copy: "שילוב מסוכן: כולם אוהבים אותך ואתה יודע את זה. תוביל מהפכה או תשרוף אימפריה — כנראה את שניהם, בשידור חי. אגדה. תזהירו את המבוגרים האחראים.",
    rule: { kind: "combo", attrs: ["charisma", "ego"], threshold: 25 },
  },
  {
    id: "H",
    portrait: "average.png",
    title: "בנית: אדם מאוזן להחריד",
    copy: "לא הצטיינת בכלום ולא נכשלת בכלום. אתה הממוצע המושלם, האדם שסקרים חולמים עליו. משעמם? נורא. יציב? להפליא. ברוך הבא לחיים נחמדים לגמרי.",
    rule: { kind: "balanced", spreadMax: 10 },
  },
];

// COVER_COPY: cover screen (spec §3 "00_Cover") — verbatim Hebrew.
const COVER_COPY = {
  title: "בונים בן אדם",
  flavor: "יצירת יצור אנושי — 100 נקודות, אפס אחריות",
  startLabel: "START",
};

// HYPE_BANDS: dynamic hype-line strings (spec §4 "Hype-copy bands") — verbatim Hebrew.
// app.js picks one based on `remaining` (and the overspend-attempt event).
const HYPE_BANDS = {
  high: "יאללה, יש עוד המון נקודות. תהיו נדיבים.", // remaining > 40
  mid: "מתחיל להיראות כמו מישהו... 👀", // remaining 5-40
  ready: "הבן אדם מוכן. לוחצים?", // remaining = 0
  overspend: "אין לך עוד נקודות! תורידו ממשהו אחר.", // overspend attempt
};
