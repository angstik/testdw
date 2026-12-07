'use client';
import { useEffect, useState } from 'react';

const allowedOrigin = 'https://angstik.github.io';
type BridgeMessage = { type: 'kv-request'; id: string; method: 'GET' | 'POST' | 'DELETE'; key: string; value?: string; confirmed?: boolean; confirmedOther?: boolean; expectedCreatedAt?: string | null };
export default function Bridge() {
  const [status, setStatus] = useState('Connexion établie. Retournez à l’application.');
  useEffect(() => {
    if (!window.opener) { setStatus('Ouvrez cette page depuis l’application Clé Valeur sur GitHub Pages.'); return; }
    const opener = window.opener;
    function receive(event: MessageEvent) {
      if (event.origin !== allowedOrigin || event.source !== opener) return;
      const message = event.data as BridgeMessage;
      if (!message || message.type !== 'kv-request' || typeof message.id !== 'string' || typeof message.key !== 'string' || !['GET','POST','DELETE'].includes(message.method) || (message.method === 'POST' && typeof message.value !== 'string')) return;
      setStatus('Traitement en cours…');
      const url = message.method === 'GET' ? '/api/entries?key=' + encodeURIComponent(message.key) : '/api/entries';
      fetch(url, {method:message.method, headers: message.method !== 'GET' ? {'Content-Type':'application/json'} : undefined, body:message.method === 'POST' ? JSON.stringify({key:message.key,value:message.value}) : message.method === 'DELETE' ? JSON.stringify({key:message.key,confirmed:message.confirmed,confirmedOther:message.confirmedOther,expectedCreatedAt:message.expectedCreatedAt}) : undefined, cache:'no-store'})
        .then(async response => ({ok:response.ok,status:response.status,body:await response.json()}))
        .catch(() => ({ok:false,status:0,body:{error:'Le serveur est indisponible.'}}))
        .then(result => { opener.postMessage({type:'kv-response',id:message.id,...result}, allowedOrigin); setStatus('Terminé. Vous pouvez fermer cette fenêtre.'); });
    }
    window.addEventListener('message',receive);
    opener.postMessage({type:'kv-ready'}, allowedOrigin);
    return () => window.removeEventListener('message',receive);
  },[]);
  return <main className="shell"><section className="intro"><h1>Clé Valeur</h1><p>{status}</p></section></main>;
}
