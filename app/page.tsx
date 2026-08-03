"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

// This describes the shape of one clothing item from our database
type ClothingItem = {
  id: number;
  image_name: string;
  image_url: string;
  category: string;
  color: string;
  style: string;
};

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState("Top");
  const [color, setColor] = useState("Black");
  const [style, setStyle] = useState("Casual");
  const [message, setMessage] = useState("");
  const [clothes, setClothes] = useState<ClothingItem[]>([]);
  const [outfitStyle, setOutfitStyle] = useState("Casual");
  const [outfit, setOutfit] = useState<{
    top: ClothingItem | null;
    bottom: ClothingItem | null;
    shoes: ClothingItem | null;
  } | null>(null);
  const [vibe, setVibe] = useState("");
  const [aiOutfit, setAiOutfit] = useState<{
    top: ClothingItem | null;
    bottom: ClothingItem | null;
    shoes: ClothingItem | null;
    reason: string;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
const [itemAId, setItemAId] = useState<number | null>(null);
const [itemBId, setItemBId] = useState<number | null>(null);
const [compareVibe, setCompareVibe] = useState("");
const [compareResult, setCompareResult] = useState<{ winner: ClothingItem; reason: string } | null>(null);
const [compareLoading, setCompareLoading] = useState(false);
  // Fetch all clothes from the database
  async function fetchClothes() {
    const { data, error } = await supabase
      .from("clothes")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.log("Fetch failed:", error);
      return;
    }

    setClothes(data as ClothingItem[]);
  }

  // Runs once when the page first loads, to show existing clothes
  useEffect(() => {
    fetchClothes();
  }, []);
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
  async function uploadImage() {
    if (!file) {
      alert("Please select an image first.");
      return;
    }
    setMessage("Checking image...");

  const base64 = await fileToBase64(file);

  const validateResponse = await fetch("/api/validate-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageBase64: base64, mimeType: file.type }),
  });

  const validateResult = await validateResponse.json();

  if (validateResult.error) {
    alert("Could not check the image right now. Please try again.");
    setMessage("");
    return;
  }

  if (!validateResult.isClothing) {
    alert(`This doesn't look like a clothing item.\n\nAI says: ${validateResult.reason}`);
    setMessage("");
    return;
  }

    // Give every upload a unique name so re-uploading the same
    // filename never clashes with an existing file in Storage.
    const uniqueFileName = `${Date.now()}-${file.name}`;

    const { error } = await supabase.storage
      .from("wardrobe")
      .upload(uniqueFileName, file);

    if (error) {
      alert(error.message);
      console.log(error);
      return;
    }

    const { data } = supabase.storage
      .from("wardrobe")
      .getPublicUrl(uniqueFileName);

    setMessage("Image uploaded successfully!");

    const { error: dbError } = await supabase.from("clothes").insert([
      {
        image_name: file.name,
        image_url: data.publicUrl,
        category: category,
        color: color,
        style: style,
      },
    ]);

    if (dbError) {
      console.log(dbError);
      alert(JSON.stringify(dbError));
    } else {
      console.log("Saved to database!");
      fetchClothes();
    }
  }

  async function deleteItem(id: number) {
    const { error } = await supabase.from("clothes").delete().eq("id", id);

    if (error) {
      console.log("Delete failed:", error);
      alert("Could not delete item.");
      return;
    }

    fetchClothes();
  }

  function createOutfit() {
    const matching = clothes.filter((item) => item.style === outfitStyle);

    const top = matching.find((item) => item.category === "Top") || null;
    const bottom = matching.find((item) => item.category === "Bottom") || null;
    const shoes = matching.find((item) => item.category === "Shoes") || null;

    if (!top || !bottom || !shoes) {
      alert(
        `Not enough ${outfitStyle} items yet. You need at least one Top, one Bottom, and one pair of Shoes tagged "${outfitStyle}".`
      );
      setOutfit(null);
      return;
    }

    setOutfit({ top, bottom, shoes });
  }

  async function generateAiOutfit() {
    if (!vibe.trim()) {
      alert("Please describe the vibe you want first.");
      return;
    }

    setAiLoading(true);
    setAiOutfit(null);

    try {
      const response = await fetch("/api/outfit-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wardrobe: clothes, vibe: vibe }),
      });

      const result = await response.json();

      if (result.error) {
        alert("AI could not generate an outfit. Try again.");
        setAiLoading(false);
        return;
      }

      const top = clothes.find((item) => item.id === result.topId) || null;
      const bottom = clothes.find((item) => item.id === result.bottomId) || null;
      const shoes = clothes.find((item) => item.id === result.shoesId) || null;

      setAiOutfit({ top, bottom, shoes, reason: result.reason });
    } catch (error) {
      console.log("AI request failed:", error);
      alert("Something went wrong talking to the AI.");
    }

    setAiLoading(false);
  }
async function compareItems() {
  if (!itemAId || !itemBId || !compareVibe.trim()) {
    alert("Please select two items and describe the vibe.");
    return;
  }

  const itemA = clothes.find((item) => item.id === itemAId);
  const itemB = clothes.find((item) => item.id === itemBId);

  if (!itemA || !itemB) return;

  setCompareLoading(true);
  setCompareResult(null);

  try {
    const response = await fetch("/api/compare-ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemA, itemB, vibe: compareVibe }),
    });

    const result = await response.json();

    if (result.error) {
      alert("AI could not compare these items.");
      setCompareLoading(false);
      return;
    }

    const winnerItem = result.winner === "A" ? itemA : itemB;
    setCompareResult({ winner: winnerItem, reason: result.reason });
  } catch (error) {
    console.log("Compare request failed:", error);
    alert("Something went wrong.");
  }

  setCompareLoading(false);
}
  return (
    <main style={{}}>
      <h1 style={{ fontStyle: "italic", fontWeight: 700 }}>
        💅 Closet Core
      </h1>

      <p
        style={{
          marginBottom: "30px",
          fontStyle: "italic",
          fontWeight: 600,
        }}
      >
        Upload your clothes, tag them, and build outfits from your wardrobe.
      </p>

      <section style={{}}>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            if (e.target.files) {
              setFile(e.target.files[0]);
            }
          }}
          style={{ marginBottom: "1rem" }}
        />

        <div
          style={{
            display: "flex",
            gap: "1rem",
            flexWrap: "wrap",
            marginBottom: "1rem",
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", fontSize: "0.85rem" }}>
            Category
            <select
  value={category}
  onChange={(e) => setCategory(e.target.value)}
  style={selectStyle}
>
  <option value="Top">Top</option>
  <option value="Bottom">Bottom</option>
  <option value="Dress">Dress</option>
  <option value="Shorts">Shorts</option>
  <option value="Skirt">Skirt</option>
  <option value="Shoes">Shoes</option>
  <option value="Jacket">Jacket</option>
  <option value="Accessory">Accessory</option>
</select>
          </label>

          <label style={{ display: "flex", flexDirection: "column", fontSize: "0.85rem" }}>
  Color
  <select
    value={color}
    onChange={(e) => setColor(e.target.value)}
    style={selectStyle}
  >
              <option value="White">White</option>
<option value="Ivory">Ivory</option>
<option value="Cream">Cream</option>
<option value="Off White">Off White</option>
<option value="Beige">Beige</option>
<option value="Sand">Sand</option>
<option value="Camel">Camel</option>
<option value="Tan">Tan</option>
<option value="Khaki">Khaki</option>
<option value="Taupe">Taupe</option>
<option value="Brown">Brown</option>
<option value="Chocolate Brown">Chocolate Brown</option>
<option value="Coffee">Coffee</option>
<option value="Black">Black</option>
<option value="Charcoal">Charcoal</option>
<option value="Grey">Grey</option>
<option value="Light Grey">Light Grey</option>
<option value="Slate">Slate</option>

<option value="Red">Red</option>
<option value="Crimson">Crimson</option>
<option value="Burgundy">Burgundy</option>
<option value="Maroon">Maroon</option>
<option value="Wine">Wine</option>
<option value="Cherry Red">Cherry Red</option>
<option value="Brick Red">Brick Red</option>
<option value="Coral">Coral</option>
<option value="Salmon">Salmon</option>
<option value="Blush Pink">Blush Pink</option>
<option value="Baby Pink">Baby Pink</option>
<option value="Hot Pink">Hot Pink</option>
<option value="Rose Pink">Rose Pink</option>
<option value="Fuchsia">Fuchsia</option>
<option value="Magenta">Magenta</option>
<option value="Dusty Rose">Dusty Rose</option>

<option value="Orange">Orange</option>
<option value="Burnt Orange">Burnt Orange</option>
<option value="Rust">Rust</option>
<option value="Peach">Peach</option>
<option value="Apricot">Apricot</option>
<option value="Mustard">Mustard</option>
<option value="Yellow">Yellow</option>
<option value="Lemon">Lemon</option>
<option value="Golden Yellow">Golden Yellow</option>
<option value="Amber">Amber</option>

<option value="Olive">Olive</option>
<option value="Sage Green">Sage Green</option>
<option value="Mint Green">Mint Green</option>
<option value="Pistachio">Pistachio</option>
<option value="Emerald">Emerald</option>
<option value="Forest Green">Forest Green</option>
<option value="Lime Green">Lime Green</option>
<option value="Sea Green">Sea Green</option>
<option value="Teal">Teal</option>
<option value="Moss Green">Moss Green</option>

<option value="Navy">Navy</option>
<option value="Royal Blue">Royal Blue</option>
<option value="Sky Blue">Sky Blue</option>
<option value="Baby Blue">Baby Blue</option>
<option value="Powder Blue">Powder Blue</option>
<option value="Denim Blue">Denim Blue</option>
<option value="Indigo">Indigo</option>
<option value="Turquoise">Turquoise</option>
<option value="Aqua">Aqua</option>
<option value="Cyan">Cyan</option>

<option value="Lavender">Lavender</option>
<option value="Lilac">Lilac</option>
<option value="Purple">Purple</option>
<option value="Violet">Violet</option>
<option value="Plum">Plum</option>
<option value="Mauve">Mauve</option>

<option value="Gold">Gold</option>
<option value="Silver">Silver</option>
<option value="Bronze">Bronze</option>
<option value="Copper">Copper</option>
<option value="Rose Gold">Rose Gold</option>

<option value="Multicolor">Multicolor</option>
</select>
</label>

<label style={{ display: "flex", flexDirection: "column", fontSize: "0.85rem" }}>
  Style
  <select
    value={style}
    onChange={(e) => setStyle(e.target.value)}
    style={selectStyle}
  >
              <option value="Casual">Casual</option>
              <option value="Formal">Formal</option>
              <option value="Y2K">Y2K</option>
              <option value="Traditional">Traditional</option>
              <option value="Ibiza">Ibiza</option>
              <option value="Streetwear">Streetwear</option>
              <option value="old money">old money</option>
          <option value="mob wife aesthetic">mob wife aesthetic</option>
          <option value="coquette">coquette</option>
          <option value="clean girl">clean girl</option>
          <option value="vintage">vintage</option>
            </select>
          </label>
        </div>

        <button onClick={uploadImage} style={buttonStyle}>
          Upload Image
        </button>

        {message && (
          <p style={{ marginTop: "0.75rem", color: "var(--success)", fontWeight: 500 }}>
            {message}
          </p>
        )}
      </section>

      <section>
        <p style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Create an outfit</p>

        <select
          value={outfitStyle}
          onChange={(e) => setOutfitStyle(e.target.value)}
          style={{ maxWidth: "200px" }}
        >
          <option value="Casual">Casual</option>
          <option value="Formal">Formal</option>
          <option value="Y2K">Y2K</option>
          <option value="Traditional">Traditional</option>
          <option value="Ibiza">Ibiza</option>
          <option value="Streetwear">Streetwear</option>
          <option value="old money">old money</option>
          <option value="mob wife aesthetic">mob wife aesthetic</option>
          <option value="coquette">coquette</option>
          <option value="clean girl">clean girl</option>
          <option value="vintage">vintage</option>
        </select>

        <button onClick={createOutfit}>Create Outfit</button>

        {outfit && (
          <div style={{ display: "flex", gap: "1rem", marginTop: "1rem", flexWrap: "wrap" }}>
            {[outfit.top, outfit.bottom, outfit.shoes].map((item) => (
              <div key={item!.id} style={{ width: "150px" }}>
                <img
                  src={item!.image_url}
                  alt={item!.image_name}
                  style={{ width: "100%", height: "150px", objectFit: "cover" }}
                />
                <p style={{ fontSize: "0.8rem", marginTop: "0.4rem" }}>
                  {item!.category} · {item!.color}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <p style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Ask AI for an outfit</p>

        <input
          type="text"
          placeholder="Describe the vibe... e.g. rainy college day"
          value={vibe}
          onChange={(e) => setVibe(e.target.value)}
          style={{ maxWidth: "300px" }}
        />

        <button onClick={generateAiOutfit} disabled={aiLoading}>
          {aiLoading ? "Thinking..." : "Ask AI"}
        </button>

        {aiOutfit && (
          <div style={{ marginTop: "1rem" }}>
            <p style={{ fontStyle: "italic", marginBottom: "0.75rem" }}>
              &quot;{aiOutfit.reason}&quot;
            </p>

            <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
              {[aiOutfit.top, aiOutfit.bottom, aiOutfit.shoes].map((item) =>
                item ? (
                  <div key={item.id} style={{ width: "150px" }}>
                    <img
                      src={item.image_url}
                      alt={item.image_name}
                      style={{ width: "100%", height: "150px", objectFit: "cover" }}
                    />
                    <p style={{ fontSize: "0.8rem", marginTop: "0.4rem" }}>
                      {item.category} · {item.color}
                    </p>
                  </div>
                ) : null
              )}
            </div>
          </div>
        )}
      </section>
      <section>
  <p style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Compare two items</p>

  <select
    value={itemAId ?? ""}
    onChange={(e) => setItemAId(Number(e.target.value))}
    style={{ marginRight: "0.5rem" }}
  >
    <option value="">Select item A</option>
    {clothes.map((item) => (
      <option key={item.id} value={item.id}>
        {item.category} - {item.color} - {item.style}
      </option>
    ))}
  </select>

  <select
    value={itemBId ?? ""}
    onChange={(e) => setItemBId(Number(e.target.value))}
  >
    <option value="">Select item B</option>
    {clothes.map((item) => (
      <option key={item.id} value={item.id}>
        {item.category} - {item.color} - {item.style}
      </option>
    ))}
  </select>

  <br />
  <br />

  <input
    type="text"
    placeholder="Describe the vibe... e.g. date night"
    value={compareVibe}
    onChange={(e) => setCompareVibe(e.target.value)}
    style={{ maxWidth: "300px" }}
  />

  <button onClick={compareItems} disabled={compareLoading}>
    {compareLoading ? "Comparing..." : "Compare"}
  </button>

  {compareResult && (
    <div style={{ marginTop: "1rem" }}>
      <p style={{ fontStyle: "italic", marginBottom: "0.75rem" }}>
        &quot;{compareResult.reason}&quot;
      </p>
      <div style={{ width: "150px" }}>
        <img
          src={compareResult.winner.image_url}
          alt={compareResult.winner.image_name}
          style={{ width: "100%", height: "150px", objectFit: "cover" }}
        />
        <p style={{ fontSize: "0.8rem", marginTop: "0.4rem" }}>
          Winner: {compareResult.winner.category} · {compareResult.winner.color}
        </p>
      </div>
    </div>
  )}
</section>

      <h2
        style={{
          fontSize: "1.3rem",
          marginBottom: "1rem",
          color: "#7B1E3D",
          fontStyle: "italic",
          fontWeight: 700,
        }}
      >
        My Wardrobe
      </h2>

      {clothes.length === 0 && (
        <p style={{ color: "var(--secondary)" }}>
          No clothes uploaded yet — add your first item above.
        </p>
      )}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        {clothes.map((item) => (
          <div
            key={item.id}
            style={{
              width: "180px",
            }}
          >
            <img
              src={item.image_url}
              alt={item.image_name}
              width={140}
              style={{
                objectFit: "cover",
                height: "180px",
                width: "100%",
              }}
            />
            <p style={{ margin: "0.5rem 0 0.25rem 0", fontSize: "0.85rem", fontWeight: 600 }}>
              {item.category}
            </p>
            <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--secondary)" }}>
              {item.color} · {item.style}
            </p>
            <button
              onClick={() => deleteItem(item.id)}
              style={{
                width: "100%",
                marginTop: "12px",
              }}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}

const selectStyle = {
  padding: "0.4rem 0.5rem",
  borderRadius: "6px",
  border: "1px solid #f0b8ce",
  marginTop: "0.25rem",
};

const buttonStyle = {
  background: "linear-gradient(135deg, #7B1E3D, #5C1530)",
  color: "#fff",
  border: "none",
  padding: "0.6rem 1.2rem",
  borderRadius: "8px",
  cursor: "pointer",
  fontWeight: 600,
  boxShadow: "0 2px 8px rgba(123, 30, 61, 0.4)",
};
