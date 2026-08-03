import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { itemA, itemB, vibe } = await req.json();

    const prompt = `You are a helpful fashion stylist. Compare these two clothing items:

Item A: ${itemA.category}, ${itemA.color}, style: ${itemA.style}
Item B: ${itemB.category}, ${itemB.color}, style: ${itemB.style}

The user wants the better choice for: "${vibe}"

Decide which one (A or B) fits better.
Reply ONLY in this exact JSON format, nothing else, no markdown formatting:
{
  "winner": "A" or "B",
  "reason": "<one short sentence explaining why this one is better for the vibe>"
}`;

    const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await response.json();
    console.log("Compare Gemini raw response:", JSON.stringify(data));
    const rawText = data.candidates[0].content.parts[0].text;
    const cleanText = rawText.replace(/```json|```/g, "").trim();
    const result = JSON.parse(cleanText);

    return NextResponse.json(result);
  } catch (error) {
    console.log("Compare AI error:", error);
    return NextResponse.json(
      { error: "Could not compare items" },
      { status: 500 }
    );
  }
}