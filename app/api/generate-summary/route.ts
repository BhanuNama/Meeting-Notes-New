import { type NextRequest, NextResponse } from "next/server"
import { generateText } from "ai"
import { createGroq } from "@ai-sdk/groq"
import { createGoogleGenerativeAI } from "@ai-sdk/google"

const groq = createGroq({
  apiKey: process.env.GROQ_API_KEY,
})

const google = createGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY,
})

export async function POST(request: NextRequest) {
  try {
    console.log("[v0] Starting summary generation")
    const { transcript, prompt, provider } = await request.json()

    console.log("[v0] Request data:", {
      transcriptLength: transcript?.length,
      promptLength: prompt?.length,
      provider,
    })

    if (!transcript || !prompt) {
      console.log("[v0] Missing required fields")
      return NextResponse.json({ error: "Transcript and prompt are required" }, { status: 400 })
    }

    let summary = ""

    if (provider === "groq") {
      if (!process.env.GROQ_API_KEY) {
        console.log("[v0] GROQ API key missing")
        return NextResponse.json({ error: "GROQ API key not configured" }, { status: 500 })
      }

      console.log("[v0] Generating with GROQ")
      const result = await generateText({
        model: groq("llama-3.3-70b-versatile"),
        system: `You are a professional meeting summarizer. Create clear, well-structured, and professional summaries.

FORMATTING GUIDELINES:
- Use **bold text** for headings and important points (will be converted to proper formatting)
- NO emojis or decorative symbols  
- Use clean, professional business language
- Structure content with clear headings
- Include actionable insights when relevant
- Use bullet points for lists (use - for bullets)
- Maintain professional tone throughout

STRUCTURE YOUR SUMMARY:
**Key Discussion Points**
- Main topics covered
- Important decisions discussed

**Decisions Made**
- Final decisions reached
- Approvals given

**Action Items** 
- Who is responsible for what
- Specific deadlines if mentioned

**Next Steps**
- Follow-up meetings or actions planned
- Timeline for implementation

Create a summary that is professional, clean, and suitable for business email communication.`,
        prompt: `${prompt}\n\nMeeting Transcript:\n${transcript}`,
        temperature: 0.3,
      })

      summary = result.text
      console.log("[v0] GROQ summary generated, length:", summary.length)
    } else if (provider === "gemini") {
      if (!process.env.GEMINI_API_KEY) {
        console.log("[v0] Gemini API key missing")
        return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 })
      }

      console.log("[v0] Generating with Gemini")
      const result = await generateText({
        model: google("gemini-1.5-flash"),
        system: `You are a professional meeting summarizer. Create clear, well-structured, and professional summaries.

FORMATTING GUIDELINES:
- Use **bold text** for headings and important points (will be converted to proper formatting)
- NO emojis or decorative symbols  
- Use clean, professional business language
- Structure content with clear headings
- Include actionable insights when relevant
- Use bullet points for lists (use - for bullets)
- Maintain professional tone throughout

STRUCTURE YOUR SUMMARY:
**Key Discussion Points**
- Main topics covered
- Important decisions discussed

**Decisions Made**
- Final decisions reached
- Approvals given

**Action Items** 
- Who is responsible for what
- Specific deadlines if mentioned

**Next Steps**
- Follow-up meetings or actions planned
- Timeline for implementation

Create a summary that is professional, clean, and suitable for business email communication.`,
        prompt: `${prompt}\n\nMeeting Transcript:\n${transcript}`,
        temperature: 0.3,
      })

      summary = result.text
      console.log("[v0] Gemini summary generated, length:", summary.length)
    } else {
      console.log("[v0] Invalid provider:", provider)
      return NextResponse.json({ error: "Invalid provider specified" }, { status: 400 })
    }

    console.log("[v0] Returning summary successfully")
    return NextResponse.json({ summary })
  } catch (error) {
    console.error("[v0] Summary generation error:", error)
    return NextResponse.json(
      {
        error: "Failed to generate summary",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
