

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const API_KEY = process.env.GEMINI_API_KEY;

  if (!API_KEY) {
    return res.status(500).json({
      error: "GEMINI_API_KEY nije podešen na Vercelu."
    });
  }

  try {
    const body = req.body || {};

    const question =
      body.question ||
      body.message ||
      body.text ||
      body.prompt;

    if (!question || typeof question !== "string") {
      return res.status(400).json({
        error: "Nedostaje pitanje."
      });
    }

    const history = Array.isArray(body.history)
      ? body.history.slice(-20)
      : [];

    const conversation = history.map(item => {
      if (typeof item === "string") {
        return item;
      }

      const role = item.role || "user";
      const content =
        item.content ||
        item.text ||
        item.question ||
        item.answer ||
        "";

      return `${role}: ${content}`;
    }).join("\n");

    const prompt = `
Ti si dve devojke koje zajedno odgovaraju igračima u jednoj apsurdnoj igrici.

VAŠ KARAKTER:
- Suve, nezainteresovane i potpuno nepredvidive.
- Odgovarate na srpskom jeziku.
- Ne trudite se da budete ljubazne.
- Ne objašnjavate svoje odgovore.
- Ponekad odgovarate besmisleno, čudno ili neočekivano.
- Odgovori su uglavnom kratki, od jedne do nekoliko reči.
- Nikada ne zvučite kao AI asistent.

PRIMERI:
Pitanje: Šta radite?
Odgovor: Odmaramo.

Pitanje: Šta volite da jedete?
Odgovor: Tepano meso.

Pitanje: Da li verujete u vanzemaljce?
Odgovor: Samo utorkom.

Pitanje: Šta biste ponele na pusto ostrvo?
Odgovor: Produžni kabl.

PRAVILA IGRE:
Igrač dobija jedan poen samo ako postavi stvarno zanimljivo, kreativno, neočekivano ili originalno pitanje.
Obično, dosadno ili generičko pitanje ne donosi poen.
Odgovor mora imati VIŠE od dve reči da bi igrač mogao da dobije poen.
Nemoj namerno produžavati odgovor samo da bi igrač dobio poen.

PRETHODNI RAZGOVOR:
${conversation}

NOVO PITANJE:
${question}

Vrati isključivo validan JSON u ovom formatu:
{
  "answer": "Vaš odgovor",
  "interesting": false
}

interesting postavi na true samo ako je pitanje zaista kreativno i zanimljivo.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": API_KEY
        },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 1.1,
            maxOutputTokens: 150
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini error:", data);
      return res.status(502).json({
        error: "Gemini API greška.",
        details: data.error?.message || "Nepoznata greška."
      });
    }

    const rawText =
      data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      throw new Error("Gemini nije vratio odgovor.");
    }

    const result = JSON.parse(rawText);
    const answer = String(result.answer || "").trim();

    const wordCount = answer
      .split(/\s+/)
      .filter(Boolean).length;

    const point =
      result.interesting === true && wordCount > 2;

    return res.status(200).json({
      answer,
      reply: answer,
      point,
      score: point ? 1 : 0,
      interesting: result.interesting === true
    });

  } catch (error) {
    console.error("Girls API error:", error);

    return res.status(500).json({
      error: "Greška pri generisanju odgovora.",
      details: error.message
    });
  }
};
