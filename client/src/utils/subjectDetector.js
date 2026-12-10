// Automatic academic subject detector using weighted STEM keywords and symbol cues

const SUBJECT_RULES = {
  Mathematics: {
    strong: [
      'matrix', 'matrices', 'determinant', 'eigenvalue', 'eigenvector', 'calculus',
      'integral', 'derivative', 'differentiate', 'limit', 'quadratic', 'polynomial',
      'theorem', 'lemma', 'corollary', 'trigonometry', 'sine', 'cosine', 'tangent',
      'logarithm', 'factorial', 'permutation', 'combination', 'probability', 'variance',
      'bmatrix', 'vmatrix', 'linear algebra', 'differential equation',
    ],
    medium: ['equation', 'function', 'graph', 'slope', 'vector', 'angle', 'triangle', 'radius', 'pi', 'root'],
    symbols: ['∫', '∬', '∑', '∏', '∂', '∇', 'sin(', 'cos(', 'tan(', 'ln(', 'log(', 'det['],
  },
  Physics: {
    strong: [
      'velocity', 'acceleration', 'momentum', 'quantum', 'wavelength', 'frequency',
      'photon', 'electron', 'proton', 'neutron', 'relativity', 'thermodynamics',
      'entropy', 'electromagnetic', 'magnetic field', 'electric field', 'voltage',
      'current', 'resistance', 'ohm', 'newton', 'joule', 'watt', 'kinetic energy',
      'potential energy', 'wave interference', 'diffraction', 'optics', 'torque', 'gravity',
    ],
    medium: ['force', 'mass', 'energy', 'power', 'wave', 'amplitude', 'phase', 'charge', 'flux'],
    symbols: ['ℏ', 'Ω', 'Δ', 'λ', 'μ', 'θ'],
  },
  Chemistry: {
    strong: [
      'molecule', 'atom', 'atomic', 'mole', 'molarity', 'stoichiometry', 'reaction',
      'equilibrium', 'catalyst', 'enthalpy', 'exothermic', 'endothermic', 'oxidation',
      'reduction', 'redox', 'covalent', 'ionic', 'acid', 'base', 'ph', 'titration',
      'combustion', 'hydrocarbon', 'isomer', 'polymer', 'alkane', 'alkene', 'aqueous',
    ],
    medium: ['yields', 'solution', 'solvent', 'solute', 'bond', 'electron', 'ion', 'compound'],
    symbols: ['→', '⇌', 'H₂O', 'CO₂', 'H₂SO₄', 'NH₃', 'CH₄', 'NaCl', 'SO₄²⁻', '⁺', '⁻', '(aq)'],
  },
  Biology: {
    strong: [
      'cell', 'mitochondria', 'nucleus', 'dna', 'rna', 'mrna', 'ribosome', 'protein',
      'enzyme', 'photosynthesis', 'cellular respiration', 'mitosis', 'meiosis',
      'chromosome', 'gene', 'allele', 'genotype', 'phenotype', 'neuron', 'synapse',
      'osmosis', 'diffusion', 'homeostasis', 'ecosystem', 'metabolism', 'chlorophyll',
    ],
    medium: ['membrane', 'tissue', 'organ', 'organism', 'bacteria', 'virus', 'glucose', 'atp'],
    symbols: ['C₆H₁₂O₆'],
  },
  'Computer Science': {
    strong: [
      'algorithm', 'big o', 'time complexity', 'space complexity', 'binary search',
      'linked list', 'binary tree', 'hash table', 'recursion', 'dynamic programming',
      'database', 'sql', 'http', 'api', 'compiler', 'operating system', 'thread',
      'mutex', 'pointer', 'array', 'graph traversal', 'bfs', 'dfs', 'machine learning',
    ],
    medium: ['function', 'variable', 'loop', 'class', 'object', 'network', 'server', 'data structure'],
    symbols: [],
  },
  Engineering: {
    strong: [
      'circuit', 'resistor', 'capacitor', 'inductor', 'kirchhoff', 'laplace transform',
      'fourier transform', 'transfer function', 'pid controller', 'bending moment',
      'shear force', 'stress', 'strain', 'youngs modulus', 'fluid dynamics',
      'reynolds number', 'signal processing', 'microcontroller', 'amplifier',
    ],
    medium: ['beam', 'load', 'voltage', 'signal', 'frequency', 'filter', 'system', 'control'],
    symbols: [],
  },
};

/**
 * Automatically detects the most likely subject from spoken/parsed lecture text.
 * Returns { subject, confidence, scores } or 'General' if not enough signal.
 */
export function detectLectureSubject(text) {
  if (!text || typeof text !== 'string' || text.trim().length < 8) {
    return { subject: 'General', confidence: 0, scores: {} };
  }

  const lower = text.toLowerCase();
  const scores = {};

  for (const [subject, rules] of Object.entries(SUBJECT_RULES)) {
    let score = 0;
    for (const kw of rules.strong) {
      if (lower.includes(kw)) score += 3;
    }
    for (const kw of rules.medium) {
      if (lower.includes(kw)) score += 1;
    }
    for (const sym of rules.symbols) {
      if (text.includes(sym)) score += 2.5;
    }
    if (score > 0) scores[subject] = score;
  }

  const entries = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    return { subject: 'General', confidence: 0, scores };
  }

  const [bestSubject, bestScore] = entries[0];
  const secondScore = entries[1]?.[1] || 0;
  const total = entries.reduce((acc, [, v]) => acc + v, 0);
  const confidence = total > 0 ? Number((bestScore / total).toFixed(2)) : 0;

  if (bestScore < 2 && secondScore === bestScore) {
    return { subject: 'General', confidence: 0, scores };
  }

  return { subject: bestSubject, confidence, scores };
}
