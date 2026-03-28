import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { noteId, text } = await req.json();
    if (!noteId || !text) {
      return new Response(JSON.stringify({ error: "noteId and text are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    await supabase.from("notes").update({ status: "processing" }).eq("id", noteId);

    const truncatedText = text.slice(0, 12000);

    const systemPrompt = `You are an expert study material generator and academic tutor. Given student notes, perform ALL of the following:

1. **SCOPE DETECTION**: Identify the subject/topic and REMOVE any irrelevant or off-topic content that doesn't belong.

2. **STRUCTURED SUMMARY** (in markdown):
   - Break the material into clear topics and subtopics
   - Use markdown headers (##, ###) for hierarchy
   - Use **bold** for key terms and definitions
   - Wrap important formulas in backticks like \`E = mc²\`
   - Mark critical concepts with 🔑 emoji prefix
   - Mark formulas/equations with 📐 emoji prefix  
   - Mark tricky/commonly-confused parts with ⚠️ emoji prefix
   - Mark definitions with 📖 emoji prefix
   - Use bullet points and numbered lists for clarity
   - Add brief explanations for complex or tricky areas students commonly struggle with
   - Fill in any gaps: if the notes are incomplete on a topic, add the missing foundational knowledge
   - Check for and note any errors, counterexamples, or common misconceptions

3. **FLASHCARDS**: Generate 10-20 flashcards as question/answer pairs covering:
   - Core definitions and concepts
   - Tricky parts that students commonly get wrong
   - Application-based questions
   - Edge cases and counterexamples

4. **WEAK AREAS**: Identify parts that seem incomplete or where students typically struggle, and provide structured explanations.

Respond with valid JSON in this exact format:
{
  "summary": "## Topic\\n\\n### Subtopic\\n\\n📖 **Definition**: ...\\n\\n🔑 **Key concept**: ...\\n\\n📐 \`formula\`\\n\\n⚠️ **Common mistake**: ...",
  "flashcards": [
    {"question": "What is X?", "answer": "X is...", "difficulty": "easy|medium|hard"},
    ...
  ],
  "weak_areas": [
    {"topic": "Topic name", "explanation": "Detailed explanation of the tricky part..."},
    ...
  ],
  "subject": "Detected subject name",
  "topics": ["Topic 1", "Topic 2", ...]
}

Rules:
- Be thorough but concise in the summary
- Fix errors and inconsistencies in the original notes
- Organize chaotic content into logical, hierarchical sections
- Use emojis as markers for visual scanning (🔑📐⚠️📖)
- Flashcards should range from easy recall to challenging application
- Weak areas should include detailed, student-friendly explanations`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Process these notes:\n\n${truncatedText}` },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("AI gateway error:", response.status, errText);
      await supabase.from("notes").update({ status: "failed" }).eq("id", noteId);

      const status = response.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "Credits exhausted. Please add funds." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error("AI processing failed");
    }

    const aiData = await response.json();
    const content = aiData.choices?.[0]?.message?.content;

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      console.error("Failed to parse AI response:", content);
      await supabase.from("notes").update({ status: "failed" }).eq("id", noteId);
      throw new Error("Invalid AI response format");
    }

    await supabase.from("notes").update({
      summary: parsed.summary || "",
      flashcards: parsed.flashcards || [],
      status: "completed",
    }).eq("id", noteId);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("process-notes error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
