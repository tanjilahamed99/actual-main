// Same marking rules the result screen uses, but run on the server.
const clean = (v) => String(v ?? "").trim().toLowerCase();

function isCorrect(student, correctData) {
  const rich = correctData && typeof correctData === "object" && !Array.isArray(correctData);
  const answer = rich ? correctData.answer : correctData;
  const s = clean(student);
  if (s === "") return false;
  return Array.isArray(answer) ? answer.map(clean).includes(s) : clean(answer) === s;
}

const BANDS = [
  [39, "9.0"], [37, "8.5"], [35, "8.0"], [33, "7.5"], [30, "7.0"], [27, "6.5"],
  [23, "6.0"], [19, "5.5"], [15, "5.0"], [13, "4.5"], [10, "4.0"], [6, "3.5"], [3, "3.0"],
];

function scoreReading(answers, answerKey) {
  const keys = Object.keys(answerKey ?? {});
  const score = keys.filter((k) => isCorrect(answers[k], answerKey[k])).length;
  const scaled = keys.length ? Math.round((score / keys.length) * 40) : 0;
  const band = BANDS.find(([min]) => scaled >= min)?.[1] ?? "2.5";
  return { score, totalQuestions: keys.length, band };
}

module.exports = { scoreReading };
