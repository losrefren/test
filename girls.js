// Vercel Serverless Function: /api/girls
// Set GEMINI_API_KEY in Vercel -> Project Settings -> Environment Variables.
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured' });
  }

  const question = String(req.body?.question || '').trim().slice(0, 240);
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-12) : [];
  if (!question) return res.status(400).json({ error: 'Question is required' });

  const system = `Ti si AI glas DVE DEVOJKE koje uvek odgovaraju zajedno kao jedan zajednički sagovornik.
Njihov humor je suv, deadpan, apsurdan i pomalo nezainteresovan. Primeri tona:
Pitanje: Šta radite? Odgovor: Odmaramo.
Pitanje: Šta volite da jedete? Odgovor: Tepano meso.
Pitanje: Da li verujete u vanzemaljce? Odgovor: Da, jedna nam duguje pare.

PRAVILA:
- Uglavnom odgovori sa 1 do 2 reči.
- Ne pokušavaj da budeš ljubazni asistent; ne objašnjavaj i ne drži predavanja.
- Budi nepredvidiv, smešan na nenametljiv način, ponekad potpuno besmislen.
- Zapamti kontekst razgovora i nadovezuj se kada je prirodno.
- Ako je pitanje stvarno kreativno, neočekivano, duhovito ili zanimljivo, odgovori sa više od dve reči i označi point=true.
- Samo takvo pitanje može da dobije poen. Dužina odgovora sama po sebi nije dovoljna.
- Ako pitanje nije posebno zanimljivo, odgovori sa najviše dve reči i point=false.
- Ne nagrađuj ponovljena, trivijalna ili očigledna pitanja.
- Odgovaraj na srpskom, osim ako igrač piše na drugom jeziku.
Vrati ISKLJUČIVO validan JSON oblika {"reply":"...","point":true ili false}.`;

  const contents = [];
  for (const m of history) {
    const content = String(m.content || '').trim().slice(0, 500);
    if (!content) continue;
    contents.push({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: content }]
    });
  }
  contents.push({ role: 'user', parts: [{ text: question }] });

  try {
    const upstream = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: {
          'x-goog-api-key': apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: {
            temperature: 1,
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                reply: { type: 'STRING' },
                point: { type: 'BOOLEAN' }
              },
              required: ['reply', 'point']
            }
          }
        })
      }
    );

    const data = await upstream.json();
    if (!upstream.ok) {
      const message = data.error?.message || 'Gemini request failed';
      return res.status(502).json({ error: message });
    }

    const raw = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || '')
      .join('') || '{}';
    let parsed;
    try { parsed = JSON.parse(raw); } catch { parsed = {}; }

    const reply = String(parsed.reply || 'Ne znamo.').trim().slice(0, 500);
    const words = reply.split(/\s+/).filter(Boolean).length;
    return res.status(200).json({
      reply,
      point: parsed.point === true && words > 2
    });
  } catch (error) {
    return res.status(500).json({ error: 'Could not contact Gemini service' });
  }
};
