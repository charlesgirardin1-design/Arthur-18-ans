/* =====================================================================
   LIVRE D'OR — API (fonction Vercel)
   GET    /api/livre          → liste des mots (du plus récent au plus ancien)
   POST   /api/livre          → { nom, message } : ajoute un mot
   DELETE /api/livre?id=…     → supprime un mot (parents uniquement : laissez-passer)
   Stockage : Vercel Blob (variable BLOB_READ_WRITE_TOKEN, ajoutée en reliant
   un « Blob store » au projet dans le tableau de bord Vercel).
   ===================================================================== */
import { put, list, del, get } from "@vercel/blob";

const PREFIXE = "livre-or/";
const APERCU_SHA256 = "abb2df2d6038f0b0998f17ffd6b480265cb0e78b55819e77a8d4e01d61b8776a";
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

async function sha256(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function estParent(request) {
  const c = (request.headers.get("cookie") || "").split(/;\s*/).find(x => x.startsWith("apercu="));
  return !!c && (await sha256(c.slice(7))) === APERCU_SHA256;
}
const stockagePret = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const acces = url => (/\.private\.blob\./.test(url) ? "private" : "public");

async function lire(b) {
  const r = await get(b.url, { access: acces(b.url), useCache: false });
  if (!r || !r.stream) return null;
  const txt = await new Response(r.stream).text();
  return JSON.parse(txt);
}
const propre = (s, max) => String(s || "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/\s+\n/g, "\n").trim().slice(0, max);

export async function GET(request) {
  if (!stockagePret()) return json({ pret: false, mots: [] });
  const parent = await estParent(request);
  let blobs = [], cursor;
  do {
    const r = await list({ prefix: PREFIXE, cursor, limit: 1000 });
    blobs = blobs.concat(r.blobs); cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor && blobs.length < 3000);
  blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  const mots = (await Promise.all(blobs.slice(0, 300).map(b => lire(b).catch(() => null)))).filter(Boolean);
  return json({ pret: true, parent, mots });
}

export async function POST(request) {
  if (!stockagePret()) return json({ erreur: "Le livre d'or n'est pas encore branché." }, 503);
  let d; try { d = await request.json(); } catch { return json({ erreur: "Message illisible." }, 400); }
  if (d.site) return json({ ok: true }); // piège à robots
  const nom = propre(d.nom, 40), message = propre(d.message, 500);
  if (nom.length < 1) return json({ erreur: "Écris ton prénom." }, 400);
  if (message.length < 2) return json({ erreur: "Écris ton message." }, 400);
  const date = new Date().toISOString();
  const id = date.replace(/[^0-9]/g, "").slice(0, 17) + "-" + Math.random().toString(36).slice(2, 8);
  const mot = { id, nom, message, date };
  const corps = JSON.stringify(mot);
  const opts = { contentType: "application/json", addRandomSuffix: false };
  try { await put(PREFIXE + id + ".json", corps, { ...opts, access: "public" }); }
  catch (e) { await put(PREFIXE + id + ".json", corps, { ...opts, access: "private" }); }
  return json({ ok: true, mot }, 201);
}

export async function DELETE(request) {
  if (!stockagePret()) return json({ erreur: "Stockage absent." }, 503);
  if (!(await estParent(request))) return json({ erreur: "Réservé aux parents." }, 403);
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9]{6,17}-[a-z0-9]{1,8}$/.test(id)) return json({ erreur: "Identifiant invalide." }, 400);
  const r = await list({ prefix: PREFIXE + id });
  await Promise.all(r.blobs.map(b => del(b.url)));
  return json({ ok: true });
}
