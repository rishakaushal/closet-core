import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { imageBase64, mimeType } = await req.json();

    const prompt = `Look at this image carefully.

Your task is to determine whether this image contains at least one wearable fashion item.

Accept the image if it contains ANY of the following:
- shirt
- t-shirt
- top
- blouse
- hoodie
- sweater
- jacket
- coat
- jeans
- pants
- trousers
- shorts
- skirt
- dress
- shoes
- sneakers
- heels
- boots
- sandals
- socks
- bag
- purse
- backpack
- belt
- hat
- cap
- scarf
- gloves
- sunglasses
- jewelry
- watch

The clothing or accessory may be:
- worn by a person
- in a mirror selfie
- part of a full outfit
- laid flat on a bed or table
- hanging on a hanger
- inside a wardrobe
- being held by someone

Reject the image if it is mainly:
- animals or pets
- food
- furniture
- electronics
- code or programming screenshots
- documents
- books
- vehicles
- landscapes
- buildings
- random household objects
- memes
- images without any visible wearable fashion item

If at least one wearable fashion item is clearly visible, return exactly:

{
  "isClothing": true,
  "reason": "short explanation"
}

Otherwise return exactly:

{
  "isClothing": false,
  "reason": "short explanation"
}

Return ONLY valid JSON. Do not use markdown or code fences.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: imageBase64 } },
              ],
            },
          ],
        }),
      }
    );

    const data = await response.json();
    const rawText = data.candidates[0].content.parts[0].text;
    const cleanText = rawText.replace(/```json|```/g, "").trim();
    let result;

try {
  result = JSON.parse(cleanText);
} catch (err) {
  console.error("JSON Parse Error:", err);
  return NextResponse.json({
    isClothing: false,
    reason: "The AI returned an invalid response."
  });
}

    return NextResponse.json(result);
  } catch (error) {
    console.log("Validate image error:", error);
    return NextResponse.json(
      { error: "Could not validate image" },
      { status: 500 }
    );
  }
}