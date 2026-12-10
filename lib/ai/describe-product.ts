export type AiProduct = {
  name: string
  description: string
  brand: string | null
  category: string
}

export type AiResult =
  | { ok: true; data: AiProduct }
  | { ok: false; reason: "no_key" | "auth" | "rate" | "other" }

const API_URL = "https://api.anthropic.com/v1/messages"
const MODEL = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5"
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"

const SYSTEM = `Eres el catalogador de Oromiel Makeup, una tienda de maquillaje y cuidado de la piel en Colombia.
Recibes la foto de UN producto y devuelves los datos para publicarlo en el catálogo.
Reglas:
- Responde SOLO con un objeto JSON, sin texto antes ni después ni bloques de código.
- Español de Colombia, tono cálido y claro.
- No inventes ingredientes, beneficios médicos, tamaños, tonos ni marcas que no se lean o vean en la foto.
- Si la foto no muestra un producto identificable, usa "name": "" y "category": "".`

function buildPrompt(categories: string[]): string {
  const list = categories.length ? categories.join(", ") : "(ninguna todavía)"
  return `Categorías que ya existen en la tienda: ${list}.

Devuelve este JSON:
{
  "name": "nombre corto del producto (máx. 60 caracteres), p. ej. 'Labial mate rojo' o 'Sérum facial de vitamina C'. Incluye la marca solo si se lee en el empaque.",
  "description": "1 o 2 frases (120 a 250 caracteres) que describan para qué sirve y cómo se ve, solo con lo visible.",
  "brand": "marca si se lee en el empaque, si no null",
  "category": "categoría según PARA QUÉ SIRVE el producto"
}

Sobre la categoría: usa EXACTAMENTE una de las existentes si el producto encaja. Si ninguna encaja, propón una nueva, corta, en plural y por uso (ejemplos: Labiales, Bases y correctores, Sombras y delineadores, Pestañinas, Rubores e iluminadores, Cuidado facial, Brochas y accesorios, Uñas, Cabello, Perfumes). Evita categorías demasiado específicas.`
}

function extractJson(text: string): unknown {
  const start = text.indexOf("{")
  const end = text.lastIndexOf("}")
  if (start === -1 || end <= start) return null
  try {
    return JSON.parse(text.slice(start, end + 1))
  } catch {
    return null
  }
}

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}

export function parseAiProduct(text: string): AiProduct | null {
  const raw = extractJson(text) as Record<string, unknown> | null
  if (!raw || typeof raw !== "object") return null
  const brand = str(raw.brand, 60)
  return {
    name: str(raw.name, 80),
    description: str(raw.description, 400),
    brand: brand && brand.toLowerCase() !== "null" ? brand : null,
    category: str(raw.category, 40),
  }
}

/** True si hay alguna llave de IA configurada (Anthropic o Gemini). */
export function aiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY)
}

/**
 * Describe un producto a partir de su foto.
 * Usa Anthropic si hay ANTHROPIC_API_KEY; si no, Gemini (tiene nivel gratis) con GEMINI_API_KEY.
 */
export async function describeProduct(
  imageBase64: string,
  categories: string[],
): Promise<AiResult> {
  if (process.env.ANTHROPIC_API_KEY) return describeWithAnthropic(imageBase64, categories)
  if (process.env.GEMINI_API_KEY) return describeWithGemini(imageBase64, categories)
  return { ok: false, reason: "no_key" }
}

async function describeWithGemini(
  imageBase64: string,
  categories: string[],
): Promise<AiResult> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return { ok: false, reason: "no_key" }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [
          {
            role: "user",
            parts: [
              { inline_data: { mime_type: "image/jpeg", data: imageBase64 } },
              { text: buildPrompt(categories) },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.3,
          // Margen amplio: algunos modelos gastan tokens "pensando" antes de responder
          maxOutputTokens: 2048,
        },
      }),
      signal: AbortSignal.timeout(40_000),
    })

    if (res.status === 401 || res.status === 403) return { ok: false, reason: "auth" }
    if (res.status === 400) {
      const detail = await res.text().catch(() => "")
      return { ok: false, reason: /api key|API_KEY/i.test(detail) ? "auth" : "other" }
    }
    if (res.status === 429 || res.status >= 500) return { ok: false, reason: "rate" }
    if (!res.ok) return { ok: false, reason: "other" }

    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    }
    const text = (json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("")
    const data = parseAiProduct(text)
    return data ? { ok: true, data } : { ok: false, reason: "other" }
  } catch {
    return { ok: false, reason: "other" }
  }
}

async function describeWithAnthropic(
  imageBase64: string,
  categories: string[],
): Promise<AiResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) return { ok: false, reason: "no_key" }

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 500,
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: { type: "base64", media_type: "image/jpeg", data: imageBase64 },
              },
              { type: "text", text: buildPrompt(categories) },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(40_000),
    })

    if (res.status === 401 || res.status === 403) return { ok: false, reason: "auth" }
    if (res.status === 429 || res.status === 529 || res.status >= 500) {
      return { ok: false, reason: "rate" }
    }
    if (!res.ok) return { ok: false, reason: "other" }

    const json = (await res.json()) as { content?: { type: string; text?: string }[] }
    const text = json.content?.find((c) => c.type === "text")?.text ?? ""
    const data = parseAiProduct(text)
    return data ? { ok: true, data } : { ok: false, reason: "other" }
  } catch {
    return { ok: false, reason: "other" }
  }
}
