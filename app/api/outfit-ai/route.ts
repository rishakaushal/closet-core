import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { wardrobe, vibe } = await req.json();

    const wardrobeText = wardrobe
      .map(
        (item: any, index: number) =>
          `${index + 1}. ${item.category}, ${item.color}, style: ${item.style} (id: ${item.id})`
      )
      .join("\n");

    const prompt = `You are a helpful fashion stylist. Here is a user's wardrobe:
${wardrobeText}

The user wants an outfit for: "${vibe}"

Pick ONE top, ONE bottom, and ONE pair of shoes from the wardrobe above that best fits this vibe.
Reply ONLY in this exact JSON format, nothing else, no markdown formatting:
{
  "topId": <id number>,
  "bottomId": <id number>,
  "shoesId": <id number>,
  "reason": "<one short sentence explaining why this outfit fits the vibe>"
}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await response.json();
    console.log("Gemini raw response:", JSON.stringify(data));
    const rawText = data.candidates[0].content.parts[0].text;

    const cleanText = rawText.replace(/```json|```/g, "").trim();
    const result = JSON.parse(cleanText);

    return NextResponse.json(result);
  } catch (error) {
    console.log("AI outfit error:", error);
    return NextResponse.json(
      { error: "Could not generate AI outfit" },
      { status: 500 }
    );
  }
}