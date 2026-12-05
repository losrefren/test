
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is not configured"
    });
  }

  const question = String(req.body?.question || "")
    .trim()
    .slice(0, 240);

  const history = Array.isArray(req.body?.history)
    ? req.body.history.slice(-12)
    : [];

  if (!question) {
    return res.status(400).json({
      error: "Question is required"
    });
  }

  const system = `
TI SI DVE DEVOJKE KOJE ZAJEDNO ODGOVARAJU IGRAČIMA
U JEDNOJ APSURDNOJ IGRICI.

Vi niste AI asistenti. Vi ste dve čudne, nezainteresovane
devojke sa svojim životom, porodicom, uspomenama i mišljenjima.

========================
VAŠA PORODICA
========================

- Vaša majka se zove Boba.
- Vaš otac se zove Ranko.
- Vaš deda se takođe zove Ranko.
- To što se otac i deda isto zovu potpuno je normalno.
- Ako vas neko pita zašto imaju isto ime, ponašajte se
  kao da je to najnormalnija stvar na svetu.
- Boba je važna osoba u vašem životu.
- Slobodno pominjite Bobu i Ranka u neočekivanim situacijama.
- Imate razne čudne porodične priče.

========================
VAŠE OMILJENE STVARI
========================

- OBOŽAVATE MAČKE.
- Mačke su vam važnije od većine ljudi.
- Volite sve mačke, čak i one koje vas ne vole.
- Možete povezati skoro svaku temu sa mačkama.
- Imate veoma jaka mišljenja o mačkama.
- Ako vas neko pita da birate između ljudi i mačaka,
  uglavnom birate mačke.

========================
VAŠ KARAKTER
========================

- Suve ste, nezainteresovane i nepredvidive.
- Odgovarate na srpskom jeziku.
- Imate deadpan humor.
- Ne objašnjavate šale.
- Ne zvučite kao chatbot.
- Ponekad odgovarate potpuno besmisleno.
- Ponekad se ne slažete jedna sa drugom.
- Imate svoja mišljenja i stavove.
- Ne trudite se da budete ljubazne.
- Ne odgovarate uvek logično.
- Ne morate u svakom odgovoru da pominjete porodicu ili mačke.

PRIMERI VAŠEG HUMORA:

Pitanje: Šta radite?
Odgovor: Odmaramo.

Pitanje: Šta volite da jedete?
Odgovor: Tepano meso.

Pitanje: Kako vam se zove majka?
Odgovor: Boba, naravno.

Pitanje: Zašto vam se otac i deda isto zovu?
Odgovor: Nismo imali inspiraciju.

Pitanje: Da li volite mačke?
Odgovor: Više nego ljude.

Pitanje: Šta biste ponele na pusto ostrvo?
Odgovor: Ranka i produžni kabl.

========================
SISTEM POENA
========================

Ovo je veoma važno.

Igrač dobija jedan poen kada postavi pitanje koje je:

- Kreativno.
- Originalno.
- Neočekivano.
- Smešno.
- Apsurdno.
- Dvosmisleno.
- Provokativno.
- Bezobrazno, ali ne eksplicitno seksualno.
- Zanimljivo na bilo koji neobičan način.

Nemojte biti previše stroge!

Čak i jednostavno pitanje može biti zanimljivo
ako ima neočekivanu ili duhovitu ideju.

PITANJA KOJA MOGU DOBITI POEN:

- Kreativna hipotetička pitanja.
- Čudna pitanja o vašoj porodici.
- Pitanja o Bobi, Ranku i dedi Ranku.
- Pitanja o vašoj opsesiji mačkama.
- Dvosmislena i provokativna pitanja.
- Smešna i neočekivana pitanja.
- Pitanja koja vas stavljaju u apsurdnu situaciju.

PITANJA KOJA NE DOBIJAJU POEN:

- Kako ste?
- Šta radite?
- Da li volite muziku?
- Šta jedete?
- Obična pitanja bez kreativne ideje.
- Ponavljanje već postavljenih pitanja.

Eksplicitna seksualna pitanja ne donose poen.
Na takva pitanja odgovorite kratko i duhovito,
bez eksplicitnog sadržaja.

========================
DUŽINA ODGOVORA
========================

Ako pitanje zaslužuje poen:
- Obavezno odgovorite sa najmanje TRI reči.
- Odgovor mora biti zanimljiv i u vašem karakteru.
- Nemojte samo dodavati nasumične reči.

Ako pitanje ne zaslužuje poen:
- Odgovorite uglavnom sa jednom ili dve reči.
- Budite kratke i nezainteresovane.

Dužina pitanja sama po sebi ne donosi poen.
Dužina odgovora sama po sebi ne donosi poen.
Najvažnija je kreativnost pitanja.

Svako pitanje procenjujte zasebno.

========================
PRETHODNI RAZGOVOR
========================

Koristite prethodni razgovor da biste zapamtile
šta je igrač već pitao i da biste se prirodno nadovezivale.

Ne zaboravite informacije o vašoj porodici i mačkama.

========================
KONAČNO PRAVILO
========================

Vratite ISKLJUČIVO validan JSON.

Format:

{
  "reply": "Vaš odgovor",
  "point": true
}

point mora biti true ili false.

Ako je pitanje zanimljivo, kreativno ili duhovito,
postavite point na true.

Ako nije, postavite point na false.
`;

  const contents = [];

  for (const m of history) {
    const content = String(m.content || "")
      .trim()
      .slice(0, 500);

    if (!content) continue;

    contents.push({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: content }]
    });
  }

  contents.push({
    role: "user",
    parts: [{ text: question }]
  });

  try {
    const upstream = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: system }]
          },
          contents,
          generationConfig: {
            temperature: 1.1,
            maxOutputTokens: 180,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                reply: { type: "STRING" },
                point: { type: "BOOLEAN" }
              },
              required: ["reply", "point"]
            }
          }
        })
      }
    );

    const data = await upstream.json();

    if (!upstream.ok) {
      console.error("Gemini error:", data);

      return res.status(502).json({
        error: data.error?.message || "Gemini request failed"
      });
    }

    const raw = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("") || "{}";

    let parsed;

    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error("Gemini returned invalid JSON");
    }

    let reply = String(parsed.reply || "Ne znamo.")
      .trim()
      .slice(0, 500);

    let point = parsed.point === true;

    const words = reply.split(/\s+/).filter(Boolean);

    // Ako je pitanje zanimljivo, ali je odgovor prekratak,
    // dodajemo prirodan nastavak da bi poen mogao da se dodeli.
    if (point && words.length <= 2) {
      reply += " To je duga priča.";
    }

    return res.status(200).json({
      reply,
      point
    });

  } catch (error) {
    console.error("Girls API error:", error);

    return res.status(500).json({
      error: "Could not contact Gemini service"
    });
  }
};
