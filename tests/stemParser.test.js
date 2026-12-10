import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanClassroomChatter,
  parseSpokenSTEM,
  isEquationLike,
  toLatexEquation,
} from '../client/src/utils/stemParser.js';
import { formatLectureNotes } from '../client/src/utils/noteFormatter.js';
import { detectLectureSubject } from '../client/src/utils/subjectDetector.js';

test('removes spoken uhms and non-note classroom chatter', () => {
  const raw =
    'Can everyone hear me? Uhm, okay so, you know, alpha squared plus um beta squared equals gamma squared. Any questions?';
  const cleaned = cleanClassroomChatter(raw);
  assert.doesNotMatch(cleaned, /\buhm\b|\bum\b|you know|can everyone hear me|any questions/i);
  assert.match(cleaned, /alpha squared plus beta squared equals gamma squared/);
});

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

test('converts basic math functions, algebra coefficients, and calculus operators', () => {
  assert.equal(
    parseSpokenSTEM('alpha squared plus beta squared equals gamma squared'),
    'α² + β² = γ²'
  );
  assert.equal(parseSpokenSTEM('two x plus three y equals five'), '2x + 3y = 5');
  assert.equal(
    parseSpokenSTEM('sine squared theta plus cosine squared theta equals one'),
    'sin²(θ) + cos²(θ) = 1'
  );
  assert.equal(parseSpokenSTEM('natural log of x plus log base 10 of y'), 'ln(x) + log₁₀(y)');
  assert.equal(parseSpokenSTEM('dy by dx equals f prime of x'), "dy/dx = f'(x)");
  assert.equal(parseSpokenSTEM('x sub i plus v naught times t'), 'xᵢ + v₀ × t');

  const rootEq = parseSpokenSTEM('y equals square root of x plus 10 to the minus 6');
  assert.match(rootEq, /y = √\(x\)/);
  assert.match(rootEq, /10⁻⁶/);
});

test('parses spoken matrices and determinants into proper matrix notation and LaTeX', () => {
  const mat1 = parseSpokenSTEM('matrix A equals 1 2 next row 3 4');
  assert.equal(mat1, 'A = [[1, 2]; [3, 4]]');
  assert.equal(isEquationLike(mat1), true);
  assert.equal(toLatexEquation(mat1), 'A = \\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}');

  const mat2 = parseSpokenSTEM('2 by 2 matrix 5 6 7 8');
  assert.equal(mat2, '[[5, 6]; [7, 8]]');

  const idMat = parseSpokenSTEM('3 by 3 identity matrix');
  assert.equal(idMat, 'I₃ = [[1, 0, 0]; [0, 1, 0]; [0, 0, 1]]');

  const det = parseSpokenSTEM('determinant of 1 2 next row 3 4');
  assert.equal(det, 'det[[1, 2]; [3, 4]]');
  assert.equal(toLatexEquation(det), '\\begin{vmatrix} 1 & 2 \\\\ 3 & 4 \\end{vmatrix}');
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

test('automatically detects lecture subject and formats structured notes', () => {
  assert.equal(
    detectLectureSubject('Today we find the eigenvalue of a 2 by 2 matrix using determinant and calculus').subject,
    'Mathematics'
  );
  assert.equal(
    detectLectureSubject('Quantum mechanics photon wavelength frequency and momentum').subject,
    'Physics'
  );
  assert.equal(
    detectLectureSubject('Molarity acid base titration and exothermic reaction equilibrium').subject,
    'Chemistry'
  );

  const md = formatLectureNotes({
    title: 'Linear Algebra 1',
    subject: 'Auto',
    durationSeconds: 125,
    rawTranscript:
      'Uhm, matrix A equals 1 2 next row 3 4. Also determinant is defined as a scalar value for a square matrix.',
  });

  assert.match(md, /\*\*Subject:\*\* Mathematics/);
  assert.match(md, /\\begin\{bmatrix\} 1 & 2 \\\\ 3 & 4 \\end\{bmatrix\}/);
});
