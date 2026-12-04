/**
 * Grading utilities strictly aligned with EXAM_STYLE_GUIDE.md:
 * - Part I: 4-option single choice (All-or-nothing)
 * - Part II: 5-option multiple select (including 0-answer "None are true")
 *   Provides BOTH:
 *     1) Strict / All-or-Nothing score (全對才得分)
 *     2) Per-Option score (逐項得分: k / 5)
 */

export function gradeQuestion(question, selectedIds = []) {
  const selectedSet = new Set(selectedIds);
  const correctSet = new Set(question.correctAnswers || []);

  if (question.part === 'I' || question.type === 'single') {
    const isStrictCorrect =
      selectedSet.size === correctSet.size &&
      [...correctSet].every((id) => selectedSet.has(id));
    return {
      isStrictCorrect,
      strictScore: isStrictCorrect ? 1 : 0,
      perOptionCorrect: isStrictCorrect ? 1 : 0,
      perOptionTotal: 1,
      perOptionRatio: isStrictCorrect ? 1 : 0,
      missedCorrect: [...correctSet].filter((id) => !selectedSet.has(id)),
      wronglySelected: [...selectedSet].filter((id) => !correctSet.has(id)),
    };
  }

  // Part II: Evaluate all 5 options independently
  const totalOpts = question.options.length;
  let matchedOpts = 0;
  const missedCorrect = [];
  const wronglySelected = [];

  for (const opt of question.options) {
    const shouldSelect = correctSet.has(opt.id);
    const didSelect = selectedSet.has(opt.id);
    if (shouldSelect === didSelect) {
      matchedOpts += 1;
    } else if (shouldSelect && !didSelect) {
      missedCorrect.push(opt.id);
    } else if (!shouldSelect && didSelect) {
      wronglySelected.push(opt.id);
    }
  }

  const isStrictCorrect = matchedOpts === totalOpts;
  return {
    isStrictCorrect,
    strictScore: isStrictCorrect ? 1 : 0,
    perOptionCorrect: matchedOpts,
    perOptionTotal: totalOpts,
    perOptionRatio: totalOpts > 0 ? matchedOpts / totalOpts : 0,
    missedCorrect,
    wronglySelected,
  };
}

export function gradeMockExam(questions, answersMap) {
  const part1Qs = questions.filter((q) => q.part === 'I');
  const part2Qs = questions.filter((q) => q.part === 'II');

  let p1Correct = 0;
  let p2StrictCorrect = 0;
  let p2PerOptionSum = 0;
  const trapHits = {};
  const chapterBreakdown = {};
  const detailed = [];

  for (const q of questions) {
    const sel = answersMap[q.id] || [];
    const result = gradeQuestion(q, sel);

    if (!chapterBreakdown[q.chapterId]) {
      chapterBreakdown[q.chapterId] = { total: 0, strictCorrect: 0, perOptionSum: 0 };
    }
    chapterBreakdown[q.chapterId].total += 1;
    chapterBreakdown[q.chapterId].strictCorrect += result.strictScore;
    chapterBreakdown[q.chapterId].perOptionSum += result.perOptionRatio;

    if (q.part === 'I') {
      p1Correct += result.strictScore;
    } else {
      p2StrictCorrect += result.strictScore;
      p2PerOptionSum += result.perOptionRatio;
    }

    if (!result.isStrictCorrect) {
      const traps = collectHitTraps(q, sel);
      for (const t of traps) {
        trapHits[t] = (trapHits[t] || 0) + 1;
      }
    }

    detailed.push({ question: q, selected: sel, result });
  }

  const p1Pct = part1Qs.length > 0 ? (p1Correct / part1Qs.length) * 100 : 0;
  const p2StrictPct = part2Qs.length > 0 ? (p2StrictCorrect / part2Qs.length) * 100 : 0;
  const p2PerOptPct = part2Qs.length > 0 ? (p2PerOptionSum / part2Qs.length) * 100 : 0;

  // Weighted Final Score: Part I = 60%, Part II = 40%
  let weightedStrict = 0;
  let weightedPerOption = 0;
  if (part1Qs.length > 0 && part2Qs.length > 0) {
    weightedStrict = p1Pct * 0.6 + p2StrictPct * 0.4;
    weightedPerOption = p1Pct * 0.6 + p2PerOptPct * 0.4;
  } else if (part1Qs.length > 0) {
    weightedStrict = p1Pct;
    weightedPerOption = p1Pct;
  } else {
    weightedStrict = p2StrictPct;
    weightedPerOption = p2PerOptPct;
  }

  return {
    part1Correct: p1Correct,
    part1Total: part1Qs.length,
    part1Pct: Math.round(p1Pct * 10) / 10,
    part2StrictCorrect: p2StrictCorrect,
    part2Total: part2Qs.length,
    part2StrictPct: Math.round(p2StrictPct * 10) / 10,
    part2PerOptPct: Math.round(p2PerOptPct * 10) / 10,
    weightedStrict: Math.round(weightedStrict * 10) / 10,
    weightedPerOption: Math.round(weightedPerOption * 10) / 10,
    trapHits,
    chapterBreakdown,
    detailed,
  };
}

export function collectHitTraps(question, selectedIds = []) {
  const hits = new Set();
  const selectedSet = new Set(selectedIds);
  const correctSet = new Set(question.correctAnswers || []);

  if (question.part === 'II' && correctSet.size === 0 && selectedSet.size > 0) {
    hits.add('none_true_trap');
  }

  for (const opt of question.options) {
    const isChosen = selectedSet.has(opt.id);
    const isTrue = correctSet.has(opt.id);
    if (isChosen !== isTrue && opt.trapType) {
      hits.add(opt.trapType);
    }
  }

  if (hits.size === 0 && Array.isArray(question.trapTypes) && question.trapTypes.length > 0) {
    hits.add(question.trapTypes[0]);
  }
  return [...hits];
}

export function getTrapBadgeStyle(color) {
  const map = {
    rose: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
    amber: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    orange: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/60',
    purple: 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/60',
    cyan: 'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800/60',
    indigo: 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60',
  };
  return map[color] || map.indigo;
}
