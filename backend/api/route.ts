import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '../../../db';
import { entries } from '../../../db/schema';
export const dynamic = 'force-dynamic';
function firstName(req: Request): string | null {
  let name = req.headers.get('oai-authenticated-user-full-name');
  if (name && req.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
    try { name = decodeURIComponent(name); } catch { name = null; }
  }
  return name?.trim().split(/\s+/u)[0] || null;
}
function isOwner(author:string|null, viewer:string|null) {
  return !!author && !!viewer && author.normalize('NFC').toLocaleLowerCase('fr') === viewer.normalize('NFC').toLocaleLowerCase('fr');
}
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('key');
  if (key === null || key.length === 0) return Response.json({error:'La clé est requise.'}, {status:400});
  try { const rows = await getDb().select().from(entries).where(eq(entries.key,key)).limit(1); return rows.length ? Response.json({...rows[0],isOwner:isOwner(rows[0].creatorFirstName,firstName(req))},{headers:{'Cache-Control':'no-store'}}) : Response.json({error:'Clé introuvable.'},{status:404}); }
  catch { return Response.json({error:'Le stockage est momentanément indisponible.'},{status:500}); }
}
export async function POST(req: Request) {
  let body: unknown; try { body = await req.json(); } catch { return Response.json({error:'JSON invalide.'},{status:400}); }
  const data = body as {key?:unknown;value?:unknown};
  if (!data || typeof data.key !== 'string' || data.key.length === 0 || typeof data.value !== 'string') return Response.json({error:'Une clé non vide et une valeur textuelle sont requises.'},{status:400});
  if (new TextEncoder().encode(data.key).length > 4096 || new TextEncoder().encode(data.value).length > 1000000) return Response.json({error:'Clé ou valeur trop volumineuse.'},{status:413});
  const creatorFirstName = firstName(req);
  const createdAt = new Date().toISOString();
  try { const result=await getDb().insert(entries).values({key:data.key,value:data.value,creatorFirstName,createdAt}).onConflictDoNothing().returning({key:entries.key}); return result.length ? Response.json({key:data.key},{status:201}) : Response.json({error:'Cette clé existe déjà.'},{status:409}); }
  catch { return Response.json({error:'Le stockage est momentanément indisponible.'},{status:500}); }
}
export async function DELETE(req: Request) {
  let data: {key?:unknown;confirmed?:unknown;confirmedOther?:unknown;expectedCreatedAt?:unknown};
  try { data=await req.json(); } catch { return Response.json({error:'JSON invalide.'},{status:400}); }
  if (!data || typeof data.key!=='string' || !data.key || data.confirmed!==true || !(data.expectedCreatedAt===null || typeof data.expectedCreatedAt==='string')) return Response.json({error:'Clé, confirmation et version requises.'},{status:400});
  try {
    const db=getDb(); const [row]=await db.select().from(entries).where(eq(entries.key,data.key)).limit(1);
    if (!row) return Response.json({error:'Clé introuvable.'},{status:404});
    if (row.createdAt!==data.expectedCreatedAt) return Response.json({error:'La paire a changé. Effectuez une nouvelle recherche.'},{status:409});
    if (!isOwner(row.creatorFirstName,firstName(req)) && data.confirmedOther!==true) return Response.json({error:'Confirmation supplémentaire requise.'},{status:403});
    const version=row.createdAt===null ? isNull(entries.createdAt) : eq(entries.createdAt,row.createdAt);
    const deleted=await db.delete(entries).where(and(eq(entries.key,data.key),version)).returning({key:entries.key});
    return deleted.length ? Response.json({deleted:true}) : Response.json({error:'La paire a changé. Effectuez une nouvelle recherche.'},{status:409});
  } catch { return Response.json({error:'Le stockage est momentanément indisponible.'},{status:500}); }
}
