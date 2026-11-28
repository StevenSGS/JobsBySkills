// Scoring logic, shared by both sides of the marketplace.
//
// The rule that matters: a score without a reason is useless. Every result here
// carries the evidence behind the number, and the AI layer is asked to explain
// what this deterministic pass already computed rather than to invent a verdict.
// When no key is present, this is the whole feature and it still works.

// Cosine-style overlap weighted by how much each skill matters to the job. A
// required skill counts more than a nice-to-have, and a candidate who is strong
// in the top requirement beats one who is mediocre in five minor ones.
export function matchScore(userSkills, jobSkills) {
  if (!jobSkills.length) {
    // A job with no skills has no basis for a score. Saying "0, weak fit" would
    // be a lie dressed as a measurement, so the caller gets an explicit reason
    // and the UI shows that instead of a number.
    return { score: null, matched: [], missing: [], extra: [], reason: "no_skills" };
  }

  const mine = new Map(userSkills.map((s) => [s.name.toLowerCase(), s.level ?? 1]));
  const totalWeight = jobSkills.reduce((sum, s) => sum + (s.weight ?? 1), 0);

  let gained = 0;
  const matched = [];
  const missing = [];

  for (const skill of jobSkills) {
    const weight = skill.weight ?? 1;
    const level = mine.get(skill.name.toLowerCase());
    if (level === undefined) {
      missing.push(skill.name);
      continue;
    }
    // Level 1 gives half the weight, level 5 gives all of it. A skill present at
    // any level is worth more than an absent one, but depth is rewarded.
    gained += weight * (0.5 + 0.5 * ((level - 1) / 4));
    matched.push({ name: skill.name, level, weight });
  }

  const extra = userSkills
    .map((s) => s.name)
    .filter((name) => !jobSkills.some((j) => j.name.toLowerCase() === name.toLowerCase()));

  const score = Math.round((gained / totalWeight) * 100);
  return { score: Math.min(100, score), matched, missing, extra };
}

// A profile improvement list, ordered by how much each gap would move the score.
export function suggestions(match, jobSkills) {
  return match.missing
    .map((name) => {
      const weight = jobSkills.find((s) => s.name === name)?.weight ?? 1;
      return { skill: name, weight };
    })
    .sort((a, b) => b.weight - a.weight)
    .map((item) => ({
      ...item,
      hint: item.weight >= 3
        ? `${item.skill} is a core requirement for this role`
        : `${item.skill} would strengthen the application`,
    }));
}

// Deterministic explanation used when no key is supplied, or when the provider
// fails. Reads like a person wrote it because it is assembled from the actual
// match data, not from a template with random words.
export function explain(match, jobTitle) {
  const parts = [];

  // Two cases where a score would be meaningless, handled before any verdict is
  // written. Both read as information rather than as a judgement of the person.
  if (match.reason === "no_skills") {
    return `${jobTitle} does not list any required skills yet, so there is nothing to compare against.`;
  }
  if (match.score === null) {
    return `There is not enough information to score ${jobTitle} yet.`;
  }

  if (match.score >= 80) {
    parts.push(`Strong fit for ${jobTitle}.`);
  } else if (match.score >= 50) {
    parts.push(`Partial fit for ${jobTitle}.`);
  } else {
    parts.push(`Weak fit for ${jobTitle} as the profile stands.`);
  }

  if (match.matched.length) {
    const names = match.matched.slice(0, 4).map((m) => `${m.name} (${m.level}/5)`).join(", ");
    parts.push(`Matches on ${names}.`);
  }
  if (match.missing.length) {
    parts.push(`Missing ${match.missing.slice(0, 4).join(", ")}.`);
  }
  if (!match.missing.length && match.matched.length) {
    parts.push("No required skill is absent.");
  }
  return parts.join(" ");
}

// Deterministic plan used when the model returns nothing usable. Same contract
// as the prompt asks for: three concrete actions built from the actual gaps.
export function fallbackPlan(tips) {
  if (!tips.length) {
    return "El perfil ya cubre todas las habilidades pedidas. " +
      "El siguiente paso es revisar la oferta con calma y postularse.";
  }
  return tips.slice(0, 3).map((tip, index) =>
    `${index + 1}. Trabaja ${tip.skill}: prepara un ejemplo propio y práctico que puedas mostrar.`
  ).join("\n");
}

// Candidate ranking for the company side. Same idea, opposite direction: the
// job's weights decide who ranks first, and each entry keeps its reasoning.
export function rankCandidates(jobSkills, candidates) {
  return candidates
    .map((candidate) => {
      const match = matchScore(candidate.skills ?? [], jobSkills);
      return { ...candidate, match };
    })
    .sort((a, b) => b.match.score - a.match.score);
}
