// Real-time deterministic spoken-STEM parser:
// Converts spoken Greek letters, mathematical expressions, and chemical equations into crisp symbols & notation.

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
 * Converts spoken chemical formulas and reactions before general math rules
 * so "two H two plus O two yields two H two O" becomes "2H₂ + O₂ → 2H₂O".
 */
function parseChemicalSpoken(text) {
  let out = text;

  // Normalize spoken spaced element pairs like "N a C l" / "C O two" / "H two S O four"
  // 1) Common multi-part spoken chemical tokens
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

  // 2) Generic Element + number word/digit (case-sensitive element check, e.g., H two -> H₂, O two -> O₂)
  out = out.replace(
    new RegExp(`\\b([A-Z][a-z]?)\\s*(${NUM_WORD_ALT}|[2-9]|1[0-2])\\b`, 'g'),
    (match, sym, numToken) => {
      if (!CHEMICAL_ELEMENTS.has(sym)) return match;
      const digits = wordToDigits(numToken);
      if (digits === '1' || digits === '0') return match;
      return `${sym}${toSubscript(digits)}`;
    }
  );

  // 3) Element ions like "H plus", "Na plus", "Ca two plus", "Cl minus", "Fe three plus"
  // Avoid mistaking reactant separator "H₂ plus O₂" for an ion charge "H₂⁺ O₂".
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

  // 4) Compact adjacent chemical sub-groups like "H₂ SO₄" -> "H₂SO₄" or "Na Cl" -> "NaCl"
  // Only join when second group starts with uppercase chemical element and has subscript/known ion
  out = out.replace(
    /\b([A-Z][a-z]?[₀-₉]+)\s+([A-Z][a-z]?[₀-₉⁺⁻]+)\b/g,
    '$1$2'
  );

  // 5) Stoichiometric number word directly before chemical species: "two H₂" -> "2H₂", "two NaCl" -> "2NaCl"
  out = out.replace(
    new RegExp(`\\b(${NUM_WORD_ALT})\\s+([A-Z][a-z]?(?:[₀-₉]+|[A-Z][a-z]?[₀-₉⁺⁻]*))`, 'gi'),
    (match, numWord, species) => {
      const digits = wordToDigits(numWord);
      if (digits === '0' || digits === '1') return match;
      return `${digits}${species}`;
    }
  );

  // 6) Reaction arrows & equilibrium
  out = out.replace(
    /\b(?:reacts?\s+to\s+form|yields|produces|gives)\b/gi,
    '→'
  );
  out = out.replace(
    /\b(?:in\s+equilibrium\s+with|reversible\s+(?:reaction|arrow)|equilibrium\s+arrow)\b/gi,
    '⇌'
  );

  // 7) State symbols when explicitly spoken in chemistry context
  out = out.replace(/\b(?:in\s+)?aqueous(?:\s+solution)?\b/gi, '(aq)');

  return out;
}

/**
 * Converts spoken Greek letters and mathematical symbols/equations.
 */
function parseGreekAndMathSpoken(text) {
  let out = text;

  // 1) Capital Greek letters: "capital delta", "uppercase sigma", etc.
  out = out.replace(
    new RegExp(`\\b(?:capital|uppercase|big)\\s+(${GREEK_ALT})\\b`, 'gi'),
    (_, name) => GREEK_UPPER[name.toLowerCase()] || _
  );

  // 2) Lowercase Greek letters: "alpha", "beta", "gamma", etc.
  out = out.replace(
    new RegExp(`\\b(${GREEK_ALT})\\b`, 'gi'),
    (_, name) => GREEK_LOWER[name.toLowerCase()] || _
  );

  // 3) Special physics/math constants & symbols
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

  // 4) Calculus & roots
  out = out.replace(/\bdouble\s+integral\s+(?:of\s+)?/gi, '∬ ');
  out = out.replace(/\bintegral\s+(?:of\s+)?/gi, '∫ ');
  out = out.replace(/\bsummation\s+(?:of\s+)?/gi, '∑ ');
  out = out.replace(/\bcube\s+root\s+of\s+([a-zA-Z0-9α-ωΑ-Ω]+)/gi, '∛($1)');
  out = out.replace(/\bsquare\s+root\s+of\s+([a-zA-Z0-9α-ωΑ-Ω]+(?:\s*[+\-*/]\s*[a-zA-Z0-9α-ωΑ-Ω]+)?)/gi, '√($1)');

  // 5) Limits: "limit as x approaches zero" -> "lim(x→0)"
  out = out.replace(
    new RegExp(`\\blimit\\s+as\\s+([a-zA-Zα-ωΑ-Ω])\\s+(?:approaches|goes\\s+to|tends\\s+to)\\s+(${NUM_WORD_ALT}|∞|[a-zA-Z0-9α-ωΑ-Ω]+)`, 'gi'),
    (_, v, target) => `lim(${v} → ${wordToDigits(target)})`
  );

  // 6) Subscripts: "x naught", "v zero", "x sub i", "a sub 1"
  out = out.replace(/(^|[\s(+\-=*/])([a-zA-Zα-ωΑ-Ω])\s+(?:naught|nought|zero)\b/gi, '$1$2₀');
  out = out.replace(
    new RegExp(`(^|[\\s(+\\-=*/])([a-zA-Zα-ωΑ-Ω])\\s+sub\\s+(${NUM_WORD_ALT}|[0-9]+|[a-zA-Z])\\b`, 'gi'),
    (_, prefix, base, sub) => `${prefix}${base}${toSubscript(wordToDigits(sub))}`
  );

  // 7) Exponents: "x squared", "alpha cubed", "x to the power of n", "10 to the minus 6"
  out = out.replace(/(^|[\s(+\-=*/])([a-zA-Z0-9α-ωΑ-Ω₀-₉)]+)\s+squared\b/gi, '$1$2²');
  out = out.replace(/(^|[\s(+\-=*/])([a-zA-Z0-9α-ωΑ-Ω₀-₉)]+)\s+cubed\b/gi, '$1$2³');
  out = out.replace(
    new RegExp(
      `(^|[\\s(+\\-=*/])([a-zA-Z0-9α-ωΑ-Ω₀-₉)]+)\\s+(?:to\\s+the\\s+power\\s+of|raised\\s+to(?:\\s+the\\s+power\\s+of)?|to\\s+the)\\s+(?:(minus|negative)\\s+)?(${NUM_WORD_ALT}|-?\\d+|[ni])\\b`,
      'gi'
    ),
    (_, prefix, base, neg, exp) => {
      const expDigits = wordToDigits(exp);
      const sign = neg ? '⁻' : '';
      return `${prefix}${base}${sign}${toSuperscript(expDigits)}`;
    }
  );

  // 8) Relational & binary operators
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

  // Arithmetic operators between short math variables, numbers, Greek symbols, or chemical species
  const subChars = '₀-₉ᵢⱼₖₙₓₐₑₕₗₘₒₚᵣₛₜᵤᵥ';
  const supChars = '⁰-⁹⁺⁻²³ⁿⁱ';
  const mathAtom = `(?:\\d+(?:\\.\\d+)?|[A-Za-zα-ωΑ-Ω][${subChars}${supChars}]*|[A-Z][a-z]?[₀-₉]+(?:[A-Z][a-z]?[₀-₉⁺⁻]*)*|\\([^)]+\\)|√\\([^)]+\\))`;
  out = out.replace(new RegExp(`(^|\\s)(${mathAtom})\\s+plus\\s+(?=${mathAtom}(?:\\s|$|[.,;]))`, 'gi'), '$1$2 + ');
  out = out.replace(new RegExp(`(^|\\s)(${mathAtom})\\s+minus\\s+(?=${mathAtom}(?:\\s|$|[.,;]))`, 'gi'), '$1$2 - ');
  out = out.replace(new RegExp(`(^|\\s)(${mathAtom})\\s+(?:times|multiplied\\s+by)\\s+(?=${mathAtom}(?:\\s|$|[.,;]))`, 'gi'), '$1$2 × ');
  out = out.replace(new RegExp(`(^|\\s)(${mathAtom})\\s+(?:divided\\s+by|over)\\s+(?=${mathAtom}(?:\\s|$|[.,;]))`, 'gi'), '$1$2 / ');

  // Standalone "plus" between already-converted chemical/math tokens like "2H₂ plus O₂"
  out = out.replace(/\s+\bplus\b\s+/gi, (m, offset, full) => {
    const before = full.slice(Math.max(0, offset - 12), offset);
    const after = full.slice(offset + m.length, offset + m.length + 12);
    if (/[A-Z₀-₉⁰-⁹⁺⁻²³α-ωΑ-Ω0-9)]\s*$/.test(before) && /^\s*[A-Z0-9α-ωΑ-Ω(]/.test(after)) {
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
  const chemParsed = parseChemicalSpoken(rawText);
  return parseGreekAndMathSpoken(chemParsed);
}

/**
 * Checks if a sentence/clause looks like a mathematical or chemical equation.
 */
export function isEquationLike(line) {
  if (!line) return false;
  return /[=≠≤≥≈∝→⇌⇒∫∬∑∏√∛]/.test(line);
}

/**
 * Converts a Unicode equation line into KaTeX-compatible LaTeX for display rendering.
 */
export function toLatexEquation(line) {
  if (!line) return '';
  let tex = line.trim();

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
    ['→', '\\rightarrow '], ['⇌', '\\rightleftharpoons '], ['⇒', '\\Rightarrow '],
    ['∴', '\\therefore '], ['∵', '\\because '], ['∀', '\\forall '], ['∃', '\\exists '],
    ['∈', '\\in '], ['°', '^\\circ '],
  ];

  for (const [uni, cmd] of unicodeToLatex) {
    tex = tex.replaceAll(uni, cmd);
  }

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
  tex = tex.replace(/([^\s=+→⇌]+)\s*\/\s*([^\s=+→⇌]+)/g, '\\frac{$1}{$2}');

  return tex.replace(/\s{2,}/g, ' ').trim();
}

export const STEM_QUICK_SYMBOLS = [
  'α', 'β', 'γ', 'δ', 'Δ', 'ε', 'θ', 'λ', 'μ', 'π', 'ρ', 'σ', 'Σ', 'φ', 'ω', 'Ω',
  '→', '⇌', '±', '≠', '≤', '≥', '≈', '∝', '∞', '√', '∫', '∑', '∂', '∇', '°',
  '²', '³', '₀', '₁', '₂', '₃', '₄', '⁺', '⁻',
];
