export async function polishTranscriptWithAI({ transcript, subject, title, provider, apiKey }) {
  if (!transcript || !transcript.trim()) {
    throw new Error('Transcript is empty');
  }
  const activeKey = apiKey || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;
  if (!activeKey) {
    throw new Error('No AI API key configured');
  }

  const chosenProvider = provider || (process.env.GEMINI_API_KEY ? 'gemini' : 'openai');
  const systemInstruction = [
    'You are an expert STEM academic lecture note formatter.',
    'Convert the raw spoken teacher transcript into clean, well-structured Markdown notes.',
    'Rules:',
    '1. Remove all spoken hesitations ("uh", "uhm", "um", "you know", "like") and non-note classroom chatter.',
    '2. Convert every spoken Greek letter (alpha, beta, gamma, delta, theta, lambda, mu, pi, sigma, omega, etc.) into proper Unicode Greek symbols (α, β, γ, Δ, θ, λ, μ, π, σ, Ω) or LaTeX inside math blocks.',
    '3. Format all spoken mathematical functions (sin, cos, tan, log, ln, derivatives, integrals, limits, equations) and matrices (using \\begin{bmatrix}...\\end{bmatrix} or \\begin{vmatrix}...\\end{vmatrix}) with KaTeX-compatible LaTeX ($...$ inline, $$...$$ display).',
    '4. Format all spoken chemical formulas and reactions cleanly with Unicode subscripts/superscripts and reaction arrows (e.g., 2H₂ + O₂ → 2H₂O, CH₃COOH ⇌ CH₃COO⁻ + H⁺).',
    '5. Organize with clear headings: Title, Key Concepts, Equations, Matrices & Reactions, Detailed Lecture Notes (bullet points), and Quick Summary.',
    '6. Preserve all factual details from the lecture without inventing facts.',
  ].join('\n');

  const userPrompt = `Subject: ${subject || 'General'}\nTitle: ${title || 'Lecture Note'}\n\nTranscript:\n${transcript}`;

  if (chosenProvider === 'gemini') {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(activeKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
    }
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n');
    if (!text) throw new Error('Empty response from Gemini API');
    return text.trim();
  }

  // OpenAI compatible endpoint
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
  }
  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content;
  if (!text) throw new Error('Empty response from OpenAI API');
  return text.trim();
}
