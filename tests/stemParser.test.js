import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpokenSTEM, isEquationLike, toLatexEquation } from '../client/src/utils/stemParser.js';
import { formatLectureNotes } from '../client/src/utils/noteFormatter.js';

test('converts lowercase and capital Greek words to Unicode symbols', () => {
  const input = 'Let alpha plus beta equal gamma and capital delta theta over capital omega';
  const out = parseSpokenSTEM(input);
  assert.match(out, /α/);
  assert.match(out, /β/);
  assert.match(out, /γ/);
  assert.match(out, /Δ/);
  assert.match(out, /θ/);
  assert.match(out, /Ω/);
});

test('converts spoken mathematical equations and calculus operators', () => {
  const eq1 = parseSpokenSTEM('alpha squared plus beta squared equals gamma squared');
  assert.equal(eq1, 'α² + β² = γ²');
  assert.equal(isEquationLike(eq1), true);

  const eq2 = parseSpokenSTEM('x sub i plus v naught times t');
  assert.equal(eq2, 'xᵢ + v₀ × t');

  const eq3 = parseSpokenSTEM('y equals square root of x plus 10 to the minus 6');
  assert.match(eq3, /y = √\(x\)/);
  assert.match(eq3, /10⁻⁶/);

  const latex = toLatexEquation('α² + β² = γ²');
  assert.match(latex, /\\alpha\s*\^\{2\}/);
  assert.match(latex, /\\gamma\s*\^\{2\}/);
});

test('converts spoken chemical formulas, reactions, and ions', () => {
  const combustion = parseSpokenSTEM('two H two plus O two yields two H two O');
  assert.equal(combustion, '2H₂ + O₂ → 2H₂O');

  const equilibrium = parseSpokenSTEM('N two plus three H two in equilibrium with two N H three');
  assert.equal(equilibrium, 'N₂ + 3H₂ ⇌ 2NH₃');

  const acid = parseSpokenSTEM('H two SO four in aqueous gives two H plus plus SO four two minus');
  assert.match(acid, /H₂SO₄/);
  assert.match(acid, /\(aq\)/);
  assert.match(acid, /H⁺/);
  assert.match(acid, /SO₄²⁻/);
});

test('formats raw lecture transcript into structured Markdown with equations', () => {
  const md = formatLectureNotes({
    title: 'Thermodynamics Lecture 1',
    subject: 'Chemistry',
    durationSeconds: 125,
    rawTranscript:
      'Enthalpy is defined as internal energy plus pressure times volume. Two H two plus O two yields two H two O. Also alpha squared plus beta squared equals gamma squared.',
  });

  assert.match(md, /# Thermodynamics Lecture 1/);
  assert.match(md, /## Key Concepts & Definitions/);
  assert.match(md, /## Equations & Reactions/);
  assert.match(md, /2H₂ \+ O₂ → 2H₂O/);
  assert.match(md, /\$\$\\alpha\s*\^\{2\} \+ \\beta\s*\^\{2\} = \\gamma\s*\^\{2\}\$\$/);
  assert.match(md, /## Detailed Lecture Notes/);
});
