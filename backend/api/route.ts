import { eq } from 'drizzle-orm';
import { getDb } from '../../../db';
import { entries } from '../../../db/schema';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('key');
  if (key === null || key.length === 0) return Response.json({error:'La clé est requise.'}, {status:400});
  try { const rows = await getDb().select().from(entries).where(eq(entries.key,key)).limit(1); return rows.length ? Response.json(rows[0],{headers:{'Cache-Control':'no-store'}}) : Response.json({error:'Clé introuvable.'},{status:404}); }
  catch { return Response.json({error:'Le stockage est momentanément indisponible.'},{status:500}); }
}
export async function POST(req: Request) {
  let body: unknown; try { body = await req.json(); } catch { return Response.json({error:'JSON invalide.'},{status:400}); }
  const data = body as {key?:unknown;value?:unknown};
  if (!data || typeof data.key !== 'string' || data.key.length === 0 || typeof data.value !== 'string') return Response.json({error:'Une clé non vide et une valeur textuelle sont requises.'},{status:400});
  if (new TextEncoder().encode(data.key).length > 4096 || new TextEncoder().encode(data.value).length > 1000000) return Response.json({error:'Clé ou valeur trop volumineuse.'},{status:413});
  const rawName = req.headers.get('oai-authenticated-user-full-name');
  let fullName = rawName;
  if (fullName && req.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
    try { fullName = decodeURIComponent(fullName); } catch { fullName = null; }
  }
  const creatorFirstName = fullName?.trim().split(/\s+/u)[0] || null;
  const createdAt = new Date().toISOString();
  try { const result=await getDb().insert(entries).values({key:data.key,value:data.value,creatorFirstName,createdAt}).onConflictDoNothing().returning({key:entries.key}); return result.length ? Response.json({key:data.key},{status:201}) : Response.json({error:'Cette clé existe déjà.'},{status:409}); }
  catch { return Response.json({error:'Le stockage est momentanément indisponible.'},{status:500}); }
}
