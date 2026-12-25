// Zayler mashina rasmi: haqiqiy suratdan bir xil pozadagi toza render (Gemini, ~$0.04).
// node scripts/zayler-cars/render.mjs <id> <surat> "<Brend Model>" [--mirror]   (--mirror: suratda mashina CHAPGA qaragan)
// Keyin: python scripts/zayler-cars/cut.py <id> (fonni kesadi, public/zayler/cars'ga qo'yadi, ratio'ni chiqaradi).
// Boshqa mashina rasmini poza namunasi qilib berma: model uning dizaynini ko'chirib qo'yadi. Surat muallifini credits.json'ga yoz.
import fs from "fs";
import sharp from "sharp";

const [id, photo, name, mirror] = process.argv.slice(2);
if (!id || !photo || !name) throw new Error('node scripts/zayler-cars/render.mjs <id> <surat> "<Brend Model>" [--mirror]');
const key = process.env.GEMINI_API_KEY ?? fs.readFileSync(".env.local", "utf8").match(/^GEMINI_API_KEY="?([^"\r\n]+)/m)[1];
const src = mirror ? await sharp(photo).flop().png().toBuffer() : photo;
const data = (await sharp(src).flatten({ background: "#ffffff" }).resize(1400, 1000, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer()).toString("base64");
const text = `Create a brand-new render of this exact car (${name}). ${mirror ? "The photo is mirrored, so write badges and lettering the normal, readable way. " : ""}The car is clean and factory-new: remove dirt, stickers, damage, and replace any blurred or whitened censored patch with clean bodywork. Keep its real design, proportions, grille, badge, headlights, wheels and paint colour.
Photorealistic studio 3D render, like a car asset in a premium racing game garage. Exactly one car, whole car visible and centred, the car fills about 78% of the frame width, with clear empty background on all four sides; nothing touches or leaves the frame.
CAMERA (identical for every car in the set): front three-quarter view, the front of the car points to the RIGHT side of the frame and slightly toward the viewer, about 35 degrees off pure side view, camera at headlight height with a very slight downward tilt, long 85 mm lens, no wide-angle distortion, car level, all wheels straight.
LIGHT: soft even studio light whose source is never visible in the picture, clean long reflections along the body, glossy paint, clear dark glass with no driver visible, crisp headlights, detailed wheels.
BACKGROUND: perfectly uniform flat mid-grey (#9a9a9a) everywhere up to every edge, no studio walls, no ceiling, no light panels, no floor line, no cast shadow, no reflection on the ground, no text, no watermark. The licence plate is a plain blank white plate with no characters.`;
const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-image:generateContent", {
    method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/jpeg", data } }, { text }] }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9" } } }),
});
const b = await r.json();
const img = b.candidates?.[0]?.content?.parts?.find((p) => p.inlineData && !p.thought);
if (!img) throw new Error(`${r.status} ${b.error?.message ?? b.candidates?.[0]?.finishReason}`);
fs.writeFileSync(`${id}.render.png`, Buffer.from(img.inlineData.data, "base64"));
console.log(`${id}.render.png tayyor`);
