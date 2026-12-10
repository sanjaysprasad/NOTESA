// Real-time deterministic spoken-STEM parser:
// 1. Removes spoken classroom filler/hesitations ("uhm", "you know", chatter)
// 2. Converts spoken Greek letters, basic math functions, algebra, calculus, matrices, and chemical equations

const GREEK_LOWER = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  omicron: 'ο',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
};

const GREEK_UPPER = {
  alpha: 'Α',
  beta: 'Β',
  gamma: 'Γ',
  delta: 'Δ',
  epsilon: 'Ε',
  zeta: 'Ζ',
  eta: 'Η',
  theta: 'Θ',
  iota: 'Ι',
  kappa: 'Κ',
  lambda: 'Λ',
  mu: 'Μ',
  nu: 'Ν',
  xi: 'Ξ',
  omicron: 'Ο',
  pi: 'Π',
  rho: 'Ρ',
  sigma: 'Σ',
  tau: 'Τ',
  upsilon: 'Υ',
  phi: 'Φ',
  chi: 'Χ',
  psi: 'Ψ',
  omega: 'Ω',
};

const NUMBER_WORDS = {
  zero: '0',
  naught: '0',
  nought: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
};

const SUPERSCRIPT_MAP = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

const SUBSCRIPT_MAP = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
  a: 'ₐ',
  e: 'ₑ',
  h: 'ₕ',
  i: 'ᵢ',
  j: 'ⱼ',
  k: 'ₖ',
  l: 'ₗ',
  m: 'ₘ',
  n: 'ₙ',
  o: 'ₒ',
  p: 'ₚ',
  r: 'ᵣ',
  s: 'ₛ',
  t: 'ₜ',
  u: 'ᵤ',
  v: 'ᵥ',
  x: 'ₓ',
};

const CHEMICAL_ELEMENTS = new Set([
  'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne',
  'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca',
  'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn',
  'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr',
  'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn',
  'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Pt', 'Au',
  'Hg', 'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn', 'Ra', 'Ac', 'Th', 'U',
]);

export function toSuperscript(str) {
  return String(str)
    .split('')
    .map((ch) => SUPERSCRIPT_MAP[ch] ?? ch)
    .join('');
}

export function toSubscript(str) {
  return String(str)
    .split('')
    .map((ch) => SUBSCRIPT_MAP[ch] ?? ch)
    .join('');
}

const NUM_WORD_ALT = Object.keys(NUMBER_WORDS).join('|');
const GREEK_ALT = Object.keys(GREEK_LOWER).join('|');

function wordToDigits(token) {
  const lower = String(token || '').toLowerCase();
  return NUMBER_WORDS[lower] ?? token;
}

/**
 * Removes spoken hesitations ("uh", "uhm", "um", "er", "ah") and non-note classroom chatter.
 */
export function cleanClassroomChatter(text) {
  if (!text || typeof text !== 'string') return '';

  const lines = text.split('\n');
  const cleanedLines = [];

  const nonNoteSentenceRe =
    /^(?:can everyone hear me|can you (?:all )?(?:hear|see) (?:me|this|the board)|are you (?:all )?following|is that clear|any questions(?: so far)?|quiet please|silence please|pay attention|put your phones? away|let'?s take attendance|don'?t forget (?:your )?homework|see you (?:all )?(?:tomorrow|next class))\b/i;

  for (const rawLine of lines) {
    // Split line into clauses by sentence punctuation to filter pure chatter sentences
    const parts = rawLine.split(/(?<=[.?!])\s+/);
    const keptParts = [];

    for (let part of parts) {
      let s = part.trim();
      if (!s) continue;

      if (nonNoteSentenceRe.test(s)) continue;

      // Remove hesitation sounds ("uh", "uhm", "um", "umm", "erm", "err", "ahh", "hmm")
      s = s.replace(/\b(?:u+h+m*|u+m+h*|e+r+m*|a+h+h*|h+m+m+)\b[,.]?\s*/gi, '');

      // Remove conversational filler phrases
      s = s.replace(
        /\b(?:you know|i mean|sort of|kind of|so yeah|okay so|alright so|let me see|hold on|wait a second|as i was saying|if you look at the (?:board|screen))\b[,.]?\s*/gi,
        ''
      );

      // Remove leading conversational openers before a comma ("Okay, ", "Alright, ", "Well, ", "So, ")
      s = s.replace(/^(?:okay|alright|well|so|anyway)\s*,\s*/i, '');

      // Clean stray punctuation/spaces
      s = s.replace(/\s+([,.;?!])/g, '$1').replace(/,{2,}/g, ',').replace(/\s{2,}/g, ' ').trim();

      if (s && !/^[.,;?!]+$/.test(s)) {
        keptParts.push(s);
      }
    }

    if (keptParts.length > 0) {
      cleanedLines.push(keptParts.join(' '));
    }
  }

  return cleanedLines.join('\n').trim();
}

/**
 * Parses spoken matrices and determinants into structured bracket notation `[[...]; [...]]` or `det[[...]; [...]]`.
 */
function parseMatrices(text) {
  let out = text;

  const tokenizeEntries = (raw) => {
    const cleaned = raw
      .replace(new RegExp(`\\b(${NUM_WORD_ALT})\\b`, 'gi'), (m) => wordToDigits(m))
      .replace(/\bnegative\s+(\d+(?:\.\d+)?|[a-zA-Zα-ωΑ-Ω])\b/gi, '-$1')
      .replace(/\bminus\s+(\d+(?:\.\d+)?|[a-zA-Zα-ωΑ-Ω])\b/gi, '-$1')
      .replace(/,/g, ' ');
    return cleaned.split(/\s+/).filter(Boolean);
  };

  // 1) Identity matrix: "3 by 3 identity matrix" or "2 by 2 identity matrix"
  out = out.replace(
    new RegExp(`\\b(${NUM_WORD_ALT}|[2-5])\\s+by\\s+(${NUM_WORD_ALT}|[2-5])\\s+identity\\s+matrix\\b`, 'gi'),
    (_, rTok) => {
      const n = Math.min(5, Math.max(2, Number(wordToDigits(rTok)) || 2));
      const rows = [];
      for (let i = 0; i < n; i++) {
        const row = [];
        for (let j = 0; j < n; j++) row.push(i === j ? '1' : '0');
        rows.push(`[${row.join(', ')}]`);
      }
      return `I${toSubscript(String(n))} = [${rows.join('; ')}]`;
    }
  );

  // 2) Explicit row-separated matrix or determinant:
  // e.g. "matrix 1 2 next row 3 4", "matrix A equals row 1 2 row 3 4", "determinant of 1 2 semicolon 3 4"
  out = out.replace(
    /\b(determinant(?:\s+of)?|matrix(?:\s+[A-Z])?(?:\s+equals)?)\s+(?:is\s+|of\s+|row\s+)?([a-zA-Z0-9α-ωΑ-Ω.,\-\s]+?(?:\b(?:next\s+row|row|semicolon)\b|;)[a-zA-Z0-9α-ωΑ-Ω.,\-\s]+?)(?=\s*(?:\bend\s+matrix\b|\bclose\s+matrix\b|[.?!]|$|\n))/gi,
    (fullMatch, header, body) => {
      const isDet = /^determinant/i.test(header);
      const nameMatch = header.match(/\bmatrix\s+([A-Z])\s+equals/i);
      const rawRows = body
        .split(/\s*(?:\bnext\s+row\b|\brow\b|\bsemicolon\b|;)\s*/i)
        .map((r) => tokenizeEntries(r))
        .filter((arr) => arr.length > 0);

      if (rawRows.length < 2) return fullMatch;
      const formatted = `[${rawRows.map((r) => `[${r.join(', ')}]`).join('; ')}]`;
      if (isDet) return `det${formatted}`;
      if (nameMatch) return `${nameMatch[1]} = ${formatted}`;
      return formatted;
    }
  );

  // Cleanup dangling "end matrix" / "close matrix"
  out = out.replace(/\s*\b(?:end|close)\s+matrix\b/gi, '');

  // 3) Dimension-based flat matrix: "2 by 2 matrix 1 2 3 4" or "2 by 3 matrix 1 2 3 4 5 6"
  out = out.replace(
    new RegExp(
      `\\b(${NUM_WORD_ALT}|[1-6])\\s+by\\s+(${NUM_WORD_ALT}|[1-6])\\s+matrix(?:\\s+([A-Z])\\s+equals)?\\s+(?:is\\s+|of\\s+)?([^.!?;\\n]+)`,
      'gi'
    ),
    (fullMatch, rTok, cTok, matName, body) => {
      const rowsCount = Number(wordToDigits(rTok));
      const colsCount = Number(wordToDigits(cTok));
      if (!rowsCount || !colsCount || rowsCount * colsCount > 36) return fullMatch;

      const tokens = tokenizeEntries(body);
      const needed = rowsCount * colsCount;
      if (tokens.length < needed) return fullMatch;

      const used = tokens.slice(0, needed);
      const trailing = tokens.slice(needed).join(' ');
      const rows = [];
      for (let r = 0; r < rowsCount; r++) {
        rows.push(`[${used.slice(r * colsCount, (r + 1) * colsCount).join(', ')}]`);
      }
      const prefix = matName ? `${matName} = ` : '';
      const matrixStr = `${prefix}[${rows.join('; ')}]`;
      return trailing ? `${matrixStr} ${trailing}` : matrixStr;
    }
  );

  return out;
}

/**
 * Converts spoken chemical formulas and reactions before general math rules
 * so "two H two plus O two yields two H two O" becomes "2H₂ + O₂ → 2H₂O".
 */
function parseChemicalSpoken(text) {
  let out = text;

  const multiPartChemicals = [
    [/\b(?:H|hydrogen)\s*(?:2|two)\s*S\s*O\s*(?:4|four)\b/gi, 'H₂SO₄'],
    [/\bH\s*N\s*O\s*(?:3|three)\b/gi, 'HNO₃'],
    [/\bH\s*(?:2|two)\s*C\s*O\s*(?:3|three)\b/gi, 'H₂CO₃'],
    [/\bH\s*(?:3|three)\s*P\s*O\s*(?:4|four)\b/gi, 'H₃PO₄'],
    [/\bH\s*C\s*l\b/gi, 'HCl'],
    [/\bNa\s*O\s*H\b/gi, 'NaOH'],
    [/\bK\s*O\s*H\b/gi, 'KOH'],
    [/\bNa\s*C\s*l\b/gi, 'NaCl'],
    [/\bCa\s*C\s*O\s*(?:3|three)\b/gi, 'CaCO₃'],
    [/\bCa\s*\(?\s*O\s*H\s*\)?\s*(?:2|two)\b/gi, 'Ca(OH)₂'],
    [/\bFe\s*(?:2|two)\s*O\s*(?:3|three)\b/gi, 'Fe₂O₃'],
    [/\bC\s*(?:6|six)\s*H\s*(?:12|twelve)\s*O\s*(?:6|six)\b/gi, 'C₆H₁₂O₆'],
    [/\bC\s*(?:2|two)\s*H\s*(?:5|five)\s*O\s*H\b/gi, 'C₂H₅OH'],
    [/\bC\s*(?:2|two)\s*H\s*(?:6|six)\b/gi, 'C₂H₆'],
    [/\bC\s*H\s*(?:4|four)\b/gi, 'CH₄'],
    [/\bN\s*H\s*(?:3|three)\b/gi, 'NH₃'],
    [/\bN\s*H\s*(?:4|four)\s*plus\b/gi, 'NH₄⁺'],
    [/\bS\s*O\s*(?:4|four)\s*(?:2|two)\s*minus\b/gi, 'SO₄²⁻'],
    [/\bN\s*O\s*(?:3|three)\s*minus\b/gi, 'NO₃⁻'],
    [/\bC\s*O\s*(?:3|three)\s*(?:2|two)\s*minus\b/gi, 'CO₃²⁻'],
    [/\bO\s*H\s*minus\b/gi, 'OH⁻'],
    [/\bH\s*(?:2|two)\s*O\s*(?:2|two)\b/gi, 'H₂O₂'],
    [/\bH\s*(?:2|two)\s*O\b/gi, 'H₂O'],
    [/\bC\s*O\s*(?:2|two)\b/gi, 'CO₂'],
    [/\bS\s*O\s*(?:2|two)\b/gi, 'SO₂'],
    [/\bN\s*O\s*(?:2|two)\b/gi, 'NO₂'],
  ];

  for (const [pattern, replacement] of multiPartChemicals) {
    out = out.replace(pattern, replacement);
  }

  out = out.replace(
    new RegExp(`\\b([A-Z][a-z]?)\\s*(${NUM_WORD_ALT}|[2-9]|1[0-2])\\b`, 'g'),
    (match, sym, numToken) => {
      if (!CHEMICAL_ELEMENTS.has(sym)) return match;
      const digits = wordToDigits(numToken);
      if (digits === '1' || digits === '0') return match;
      return `${sym}${toSubscript(digits)}`;
    }
  );

  out = out.replace(
    new RegExp(
      `\\b([A-Z][a-z]?(?:[₀-₉]+)?)\\s+(?:(${NUM_WORD_ALT}|[2-9])\\s+)?(plus|minus)(?=\\s*(?:$|[,.;→⇌]|\\b(?:plus|yields|produces|gives|reacts|in|and)\\b))`,
      'g'
    ),
    (match, species, chargeNum, signWord) => {
      const baseSym = species.replace(/[₀-₉]+$/, '');
      if (!CHEMICAL_ELEMENTS.has(baseSym)) return match;
      const sign = signWord.toLowerCase() === 'plus' ? '⁺' : '⁻';
      const chargeDigits = chargeNum ? toSuperscript(wordToDigits(chargeNum)) : '';
      return `${species}${chargeDigits}${sign}`;
    }
  );

  out = out.replace(/\b([A-Z][a-z]?[₀-₉]+)\s+([A-Z][a-z]?[₀-₉⁺⁻]+)\b/g, '$1$2');

  out = out.replace(
    new RegExp(`\\b(${NUM_WORD_ALT})\\s+([A-Z][a-z]?(?:[₀-₉]+|[A-Z][a-z]?[₀-₉⁺⁻]*))`, 'gi'),
    (match, numWord, species) => {
      const digits = wordToDigits(numWord);
      if (digits === '0' || digits === '1') return match;
      return `${digits}${species}`;
    }
  );

  out = out.replace(/\b(?:reacts?\s+to\s+form|yields|produces|gives)\b/gi, '→');
  out = out.replace(/\b(?:in\s+equilibrium\s+with|reversible\s+(?:reaction|arrow)|equilibrium\s+arrow)\b/gi, '⇌');
  out = out.replace(/\b(?:in\s+)?aqueous(?:\s+solution)?\b/gi, '(aq)');

  return out;
}

/**
 * Converts spoken Greek letters, basic math functions, algebra, and calculus expressions.
 */
function parseGreekAndMathSpoken(text) {
  let out = text;

  // 1) Spoken common fractions
  const spokenFractions = [
    [/\bone\s+half\b/gi, '1/2'],
    [/\bone\s+third\b/gi, '1/3'],
    [/\btwo\s+thirds\b/gi, '2/3'],
    [/\bone\s+(?:fourth|quarter)\b/gi, '1/4'],
    [/\bthree\s+(?:fourths|quarters)\b/gi, '3/4'],
    [/\bone\s+fifth\b/gi, '1/5'],
    [/\btwo\s+fifths\b/gi, '2/5'],
    [/\bthree\s+fifths\b/gi, '3/5'],
    [/\bfour\s+fifths\b/gi, '4/5'],
  ];
  for (const [pat, rep] of spokenFractions) {
    out = out.replace(pat, rep);
  }

  // 2) Capital & lowercase Greek letters
  out = out.replace(
    new RegExp(`\\b(?:capital|uppercase|big)\\s+(${GREEK_ALT})\\b`, 'gi'),
    (_, name) => GREEK_UPPER[name.toLowerCase()] || _
  );
  out = out.replace(
    new RegExp(`\\b(${GREEK_ALT})\\b`, 'gi'),
    (_, name) => GREEK_LOWER[name.toLowerCase()] || _
  );

  // 3) Constants & special symbols
  out = out.replace(/\bh[\s-]?bar\b/gi, 'ℏ');
  out = out.replace(/\binfinity\b/gi, '∞');
  out = out.replace(/\bpartial\s+derivative\b/gi, '∂');
  out = out.replace(/\bpartial\b/gi, '∂');
  out = out.replace(/\b(?:nabla|del\s+operator)\b/gi, '∇');
  out = out.replace(/\btherefore\b/gi, '∴');
  out = out.replace(/\bbecause\b/gi, '∵');
  out = out.replace(/\bfor\s+all\b/gi, '∀');
  out = out.replace(/\bthere\s+exists\b/gi, '∃');
  out = out.replace(/\belement\s+of\b/gi, '∈');

  // 4) Derivatives & function notation:
  // "dy by dx" / "dy over dx", "d by dx of", "f double prime of x", "f prime of x", "f of x"
  out = out.replace(/\bd([a-zA-Z])\s+(?:by|over)\s+d([a-zA-Z])\b/g, 'd$1/d$2');
  out = out.replace(/\bd\s+(?:by|over)\s+d([a-zA-Z])\s+(?:of\s+)?/g, 'd/d$1 ');
  out = out.replace(/\b([fghpFGH])\s+double\s+prime\s+of\s+([a-zA-Zα-ωΑ-Ω])\b/g, "$1''($2)");
  out = out.replace(/\b([fghpFGH])\s+prime\s+of\s+([a-zA-Zα-ωΑ-Ω])\b/g, "$1'($2)");
  out = out.replace(/\b([fghpqFGH])\s+of\s+([a-zA-Z0-9α-ωΑ-Ω]+)\b/g, '$1($2)');

  // 5) Trig, inverse trig, hyperbolic, log, exp, absolute value, factorial
  const trigMap = {
    sine: 'sin',
    sin: 'sin',
    cosine: 'cos',
    cos: 'cos',
    tangent: 'tan',
    tan: 'tan',
    secant: 'sec',
    sec: 'sec',
    cosecant: 'csc',
    csc: 'csc',
    cotangent: 'cot',
    cot: 'cot',
  };
  const trigKeys = Object.keys(trigMap).join('|');

  // Inverse trig: "inverse sine of x" / "sine inverse of x" / "arc sine of x" / "arcsin x"
  out = out.replace(
    new RegExp(`\\b(?:inverse\\s+(${trigKeys})|(${trigKeys})\\s+inverse|arc\\s*(${trigKeys}))\\s+(?:of\\s+)?([a-zA-Z0-9α-ωΑ-Ω/]+)`, 'gi'),
    (_, t1, t2, t3, arg) => `${trigMap[(t1 || t2 || t3).toLowerCase()]}⁻¹(${arg})`
  );

  // Trig squared/cubed: "sine squared theta" -> "sin²(θ)"
  out = out.replace(
    new RegExp(`\\b(${trigKeys})\\s+(squared|cubed)\\s+(?:of\\s+)?([a-zA-Z0-9α-ωΑ-Ω]+)`, 'gi'),
    (_, fn, pow, arg) => `${trigMap[fn.toLowerCase()]}${pow.toLowerCase() === 'squared' ? '²' : '³'}(${arg})`
  );

  // Regular trig: "sine of theta", "cos x", "tan 45"
  out = out.replace(
    new RegExp(`\\b(${trigKeys})\\s+(?:of\\s+)?([a-zA-Z0-9α-ωΑ-Ω]+)`, 'gi'),
    (_, fn, arg) => `${trigMap[fn.toLowerCase()]}(${arg})`
  );

  // Logarithms & Exponentials
  out = out.replace(
    new RegExp(`\\b(?:natural\\s+log(?:arithm)?|ln)\\s+(?:of\\s+)?([a-zA-Z0-9α-ωΑ-Ω()+\\-]+)`, 'gi'),
    'ln($1)'
  );
  out = out.replace(
    new RegExp(`\\blog(?:arithm)?\\s+base\\s+(${NUM_WORD_ALT}|\\d+|[a-zA-Z])\\s+(?:of\\s+)?([a-zA-Z0-9α-ωΑ-Ω]+)`, 'gi'),
    (_, base, arg) => `log${toSubscript(wordToDigits(base))}(${arg})`
  );
  out = out.replace(
    /\b(?:log|logarithm)\s+(?:of\s+)?([a-zA-Z0-9α-ωΑ-Ω]+)\b/gi,
    'log($1)'
  );
  out = out.replace(
    /\bexponential\s+(?:of\s+)?([a-zA-Z0-9α-ωΑ-Ω\-]+)\b/gi,
    'exp($1)'
  );

  // Absolute value / modulus & factorials
  out = out.replace(/\b(?:absolute\s+value|modulus|mod)\s+of\s+([a-zA-Z0-9α-ωΑ-Ω\s+\-*/]+?)(?=\s*(?:$|[.,;=≠≤≥<>+]|plus|minus|times|equals))/gi, (_, expr) => `|${expr.trim()}|`);
  out = out.replace(
    new RegExp(`\\b(${NUM_WORD_ALT}|\\d+|[a-zA-Zα-ωΑ-Ω])\\s+factorial\\b`, 'gi'),
    (_, val) => `${wordToDigits(val)}!`
  );

  // Bars & hats: "x bar", "i hat"
  out = out.replace(/\b([a-zA-Zα-ωΑ-Ω])\s+bar\b/g, '$1̄');
  out = out.replace(/\b([a-zA-Z])\s+hat\b/g, '$1̂');

  // 6) Calculus & roots
  out = out.replace(/\bdouble\s+integral\s+(?:of\s+)?/gi, '∬ ');
  out = out.replace(/\bintegral\s+(?:of\s+)?/gi, '∫ ');
  out = out.replace(/\bsummation\s+(?:of\s+)?/gi, '∑ ');
  out = out.replace(/\bcube\s+root\s+of\s+([a-zA-Z0-9α-ωΑ-Ω]+)/gi, '∛($1)');
  out = out.replace(/\bsquare\s+root\s+of\s+([a-zA-Z0-9α-ωΑ-Ω]+(?:\s*[+\-*/]\s*[a-zA-Z0-9α-ωΑ-Ω]+)?)/gi, '√($1)');

  // 7) Limits
  out = out.replace(
    new RegExp(`\\blimit\\s+as\\s+([a-zA-Zα-ωΑ-Ω])\\s+(?:approaches|goes\\s+to|tends\\s+to)\\s+(${NUM_WORD_ALT}|∞|[a-zA-Z0-9α-ωΑ-Ω]+)`, 'gi'),
    (_, v, target) => `lim(${v} → ${wordToDigits(target)})`
  );

  // 8) Subscripts: "x naught", "v zero", "x sub i", "a sub 1"
  out = out.replace(/(^|[\s(+\-=*/])([a-zA-Zα-ωΑ-Ω])\s+(?:naught|nought|zero)\b/gi, '$1$2₀');
  out = out.replace(
    new RegExp(`(^|[\\s(+\\-=*/])([a-zA-Zα-ωΑ-Ω])\\s+sub\\s+(${NUM_WORD_ALT}|[0-9]+|[a-zA-Z])\\b`, 'gi'),
    (_, prefix, base, sub) => `${prefix}${base}${toSubscript(wordToDigits(sub))}`
  );

  // 9) Exponents: "x squared", "alpha cubed", "e to the minus x", "10 to the minus 6"
  out = out.replace(/(^|[\s(+\-=*/])([a-zA-Z0-9α-ωΑ-Ω₀-₉)]+)\s+squared\b/gi, '$1$2²');
  out = out.replace(/(^|[\s(+\-=*/])([a-zA-Z0-9α-ωΑ-Ω₀-₉)]+)\s+cubed\b/gi, '$1$2³');
  out = out.replace(
    new RegExp(
      `(^|[\\s(+\\-=*/])([a-zA-Z0-9α-ωΑ-Ω₀-₉)]+)\\s+(?:to\\s+the\\s+power\\s+of|raised\\s+to(?:\\s+the\\s+power\\s+of)?|to\\s+the)\\s+(?:(minus|negative)\\s+)?(${NUM_WORD_ALT}|-?\\d+|[a-zA-Z])\\b`,
      'gi'
    ),
    (_, prefix, base, neg, exp) => {
      const expDigits = wordToDigits(exp);
      const sign = neg ? '⁻' : '';
      // If all chars have superscript glyphs, use Unicode superscripts; otherwise use ^(expr)
      const fullExp = `${neg ? '-' : ''}${expDigits}`;
      const canUnicode = fullExp.split('').every((c) => SUPERSCRIPT_MAP[c] !== undefined);
      if (canUnicode) {
        return `${prefix}${base}${sign}${toSuperscript(expDigits)}`;
      }
      return `${prefix}${base}^(${fullExp})`;
    }
  );

  // 10) Spoken coefficients & numbers in math context:
  // "two x" -> "2x", "three alpha" -> "3α", "equals five" -> "= 5", "plus ten" -> "+ 10"
  out = out.replace(
    new RegExp(`\\b(${NUM_WORD_ALT})\\s+([a-zA-Zα-ωΑ-Ω])(?=[\\s²³⁰-⁹₀-₉()*/+\\-=.,;]|$)`, 'gi'),
    (m, numW, sym) => {
      // Avoid English phrases like "one a", "one i", "two in", etc.
      if (sym === 'a' || sym === 'A' || sym === 'I') return m;
      return `${wordToDigits(numW)}${sym}`;
    }
  );

  // 11) Relational operators
  out = out.replace(/\b(?:is\s+)?not\s+equal\s+to\b/gi, '≠');
  out = out.replace(/\b(?:is\s+)?greater\s+than\s+or\s+equal\s+to\b/gi, '≥');
  out = out.replace(/\b(?:is\s+)?less\s+than\s+or\s+equal\s+to\b/gi, '≤');
  out = out.replace(/\b(?:is\s+)?approximately\s+(?:equal\s+to)?\b/gi, '≈');
  out = out.replace(/\b(?:is\s+)?proportional\s+to\b/gi, '∝');
  out = out.replace(/\b(?:is\s+)?equivalent\s+to\b/gi, '≡');
  out = out.replace(/\b(?:is\s+)?greater\s+than\b/gi, '>');
  out = out.replace(/\b(?:is\s+)?less\s+than\b/gi, '<');
  out = out.replace(/\bplus\s+or\s+minus\b|\bplus\s+minus\b/gi, '±');
  out = out.replace(/\b(?:is\s+)?equal(?:s)?(?:\s+to)?\b/gi, '=');
  out = out.replace(/\bimplies\b/gi, '⇒');

  // Convert number words directly adjacent to '=' or arithmetic keywords ("= five" -> "= 5")
  out = out.replace(
    new RegExp(`([=+\\-*/≠≤≥≈])\\s*(${NUM_WORD_ALT})\\b`, 'gi'),
    (_, op, numW) => `${op} ${wordToDigits(numW)}`
  );
  out = out.replace(
    new RegExp(`\\b(${NUM_WORD_ALT})\\s*(?=(?:plus|minus|times|multiplied\\s+by|divided\\s+by|over|[=+\\-*/≠≤≥≈]))`, 'gi'),
    (_, numW) => wordToDigits(numW)
  );

  // Arithmetic operators between math atoms (including trig/log/f(x), matrices, Greek, numbers, variables, chemical species)
  const subChars = '₀-₉ᵢⱼₖₙₓₐₑₕₗₘₒₚᵣₛₜᵤᵥ';
  const supChars = '⁰-⁹⁺⁻²³ⁿⁱ';
  const fnAtom = `(?:sin|cos|tan|sec|csc|cot|ln|log(?:[${subChars}]+)?|exp|[fghpqFGH]'*)[${supChars}]*\\([^)]+\\)`;
  const mathAtom = `(?:\\d+(?:\\.\\d+)?!?(?:[a-zA-Zα-ωΑ-Ω][${subChars}${supChars}]*)?|${fnAtom}|\\|[^|]+\\||[A-Za-zα-ωΑ-Ω][${subChars}${supChars}]*[̄̂!]?|[A-Z][a-z]?[₀-₉]+(?:[A-Z][a-z]?[₀-₉⁺⁻]*)*|\\([^)]+\\)|√\\([^)]+\\)|\\^\\([^)]+\\))`;

  out = out.replace(new RegExp(`(^|\\s)(${mathAtom})\\s+plus\\s+(?=${mathAtom}(?:\\s|$|[.,;=]))`, 'gi'), '$1$2 + ');
  out = out.replace(new RegExp(`(^|\\s)(${mathAtom})\\s+minus\\s+(?=${mathAtom}(?:\\s|$|[.,;=]))`, 'gi'), '$1$2 - ');
  out = out.replace(new RegExp(`(^|\\s)(${mathAtom})\\s+(?:times|multiplied\\s+by|cross)\\s+(?=${mathAtom}(?:\\s|$|[.,;=]))`, 'gi'), '$1$2 × ');
  out = out.replace(new RegExp(`(^|\\s)(${mathAtom})\\s+dot\\s+(?=${mathAtom}(?:\\s|$|[.,;=]))`, 'gi'), '$1$2 · ');
  out = out.replace(new RegExp(`(^|\\s)(${mathAtom})\\s+(?:divided\\s+by|over)\\s+(?=${mathAtom}(?:\\s|$|[.,;=]))`, 'gi'), '$1$2 / ');

  // Standalone "plus" between already-converted chemical/math tokens like "2H₂ plus O₂"
  out = out.replace(/\s+\bplus\b\s+/gi, (m, offset, full) => {
    const before = full.slice(Math.max(0, offset - 14), offset);
    const after = full.slice(offset + m.length, offset + m.length + 14);
    if (/[A-Z₀-₉⁰-⁹⁺⁻²³α-ωΑ-Ω0-9)|!]\s*$/.test(before) && /^\s*[A-Z0-9α-ωΑ-Ω(|]/.test(after)) {
      return ' + ';
    }
    return m;
  });

  // Degrees after numbers: "90 degrees" -> "90°"
  out = out.replace(/\b(\d+(?:\.\d+)?)\s+degrees?\b/gi, '$1°');

  // Clean up spacing around operators
  out = out.replace(/\s*([=≠≤≥≈∝→⇌⇒])\s*/g, ' $1 ');
  out = out.replace(/\s{2,}/g, ' ').trim();

  return out;
}

/**
 * Main entry point for real-time speech-to-STEM conversion.
 */
export function parseSpokenSTEM(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  const chatterCleaned = cleanClassroomChatter(rawText);
  if (!chatterCleaned) return '';
  const matrixParsed = parseMatrices(chatterCleaned);
  const chemParsed = parseChemicalSpoken(matrixParsed);
  return parseGreekAndMathSpoken(chemParsed);
}

/**
 * Checks if a sentence/clause looks like a mathematical equation, matrix, or chemical reaction.
 */
export function isEquationLike(line) {
  if (!line) return false;
  return /[=≠≤≥≈∝→⇌⇒∫∬∑∏√∛]|(?:\[\[[^\]]+\](?:\s*;\s*\[[^\]]+\])+\])/.test(line);
}

/**
 * Converts a Unicode equation or matrix line into KaTeX-compatible LaTeX for display rendering.
 */
export function toLatexEquation(line) {
  if (!line) return '';
  let tex = line.trim();

  // Convert matrices & determinants first: det[[1, 2]; [3, 4]] or [[1, 2]; [3, 4]]
  tex = tex.replace(/(det)?\[(\[[^\]]+\](?:\s*;\s*\[[^\]]+\])+)\]/g, (_, isDet, innerRows) => {
    const env = isDet ? 'vmatrix' : 'bmatrix';
    const rows = innerRows
      .split(/\s*;\s*/)
      .map((row) => row.replace(/^\[|\]$/g, '').split(/\s*,\s*/).join(' & '))
      .join(' \\\\ ');
    return `\\begin{${env}} ${rows} \\end{${env}}`;
  });

  const unicodeToLatex = [
    ['α', '\\alpha '], ['β', '\\beta '], ['γ', '\\gamma '], ['δ', '\\delta '],
    ['ε', '\\epsilon '], ['ζ', '\\zeta '], ['η', '\\eta '], ['θ', '\\theta '],
    ['ι', '\\iota '], ['κ', '\\kappa '], ['λ', '\\lambda '], ['μ', '\\mu '],
    ['ν', '\\nu '], ['ξ', '\\xi '], ['π', '\\pi '], ['ρ', '\\rho '],
    ['σ', '\\sigma '], ['τ', '\\tau '], ['υ', '\\upsilon '], ['φ', '\\phi '],
    ['χ', '\\chi '], ['ψ', '\\psi '], ['ω', '\\omega '],
    ['Γ', '\\Gamma '], ['Δ', '\\Delta '], ['Θ', '\\Theta '], ['Λ', '\\Lambda '],
    ['Ξ', '\\Xi '], ['Π', '\\Pi '], ['Σ', '\\Sigma '], ['Φ', '\\Phi '],
    ['Ψ', '\\Psi '], ['Ω', '\\Omega '],
    ['ℏ', '\\hbar '], ['∞', '\\infty '], ['∂', '\\partial '], ['∇', '\\nabla '],
    ['∫', '\\int '], ['∬', '\\iint '], ['∑', '\\sum '], ['∏', '\\prod '],
    ['≠', '\\neq '], ['≤', '\\leq '], ['≥', '\\geq '], ['≈', '\\approx '],
    ['∝', '\\propto '], ['≡', '\\equiv '], ['±', '\\pm '], ['×', '\\times '],
    ['·', '\\cdot '], ['→', '\\rightarrow '], ['⇌', '\\rightleftharpoons '], ['⇒', '\\Rightarrow '],
    ['∴', '\\therefore '], ['∵', '\\because '], ['∀', '\\forall '], ['∃', '\\exists '],
    ['∈', '\\in '], ['°', '^\\circ '],
  ];

  for (const [uni, cmd] of unicodeToLatex) {
    tex = tex.replaceAll(uni, cmd);
  }

  // Convert trig/log names to proper LaTeX operators
  tex = tex.replace(/\b(sin|cos|tan|sec|csc|cot|ln|log|exp)\b/g, '\\$1');

  // Convert ^(expr) to ^{expr}
  tex = tex.replace(/\^\(([^)]+)\)/g, '^{$1}');

  // Convert superscript runs (e.g. ² -> ^{2}, ⁻⁶ -> ^{-6})
  const revSuper = {
    '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
    '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
    '⁺': '+', '⁻': '-', 'ⁿ': 'n', 'ⁱ': 'i',
  };
  tex = tex.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱ]+/g, (run) => {
    const inner = run.split('').map((c) => revSuper[c] ?? c).join('');
    return `^{${inner}}`;
  });

  // Convert subscript runs (e.g. ₂ -> _{2})
  const revSub = {
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
    '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
    'ᵢ': 'i', 'ⱼ': 'j', 'ₖ': 'k', 'ₙ': 'n', 'ₓ': 'x',
  };
  tex = tex.replace(/[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₓ]+/g, (run) => {
    const inner = run.split('').map((c) => revSub[c] ?? c).join('');
    return `_{${inner}}`;
  });

  // Convert √(...) to \sqrt{...}
  tex = tex.replace(/√\(([^)]+)\)/g, '\\sqrt{$1}');
  tex = tex.replace(/∛\(([^)]+)\)/g, '\\sqrt[3]{$1}');

  // Convert simple fractions a / b -> \frac{a}{b}
  tex = tex.replace(/([^\s=+→⇌&\\]+)\s*\/\s*([^\s=+→⇌&\\]+)/g, '\\frac{$1}{$2}');

  return tex.replace(/\s{2,}/g, ' ').trim();
}

export const STEM_QUICK_SYMBOLS = [
  'α', 'β', 'γ', 'δ', 'Δ', 'ε', 'θ', 'λ', 'μ', 'π', 'ρ', 'σ', 'Σ', 'φ', 'ω', 'Ω',
  '→', '⇌', '±', '≠', '≤', '≥', '≈', '∝', '∞', '√', '∫', '∑', '∂', '∇', '°',
  '²', '³', '₀', '₁', '₂', '₃', '₄', '⁺', '⁻',
];
