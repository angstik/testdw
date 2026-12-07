'use strict';
const BACKEND='https://cle-valeur-qr.weden67.chatgpt.site';
const $=id=>document.getElementById(id);
let mode='find', installPrompt=null, stream=null, frame=0, lastValue='';
if('serviceWorker' in navigator)navigator.serviceWorker.register('/testdw/sw.js').catch(()=>{});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;$('install').hidden=false});
$('install').addEventListener('click',async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('install').hidden=true}});
document.querySelectorAll('.tab').forEach(button=>button.addEventListener('click',()=>{mode=button.dataset.tab;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b===button));$('value-area').hidden=mode!=='create';$('title').textContent=mode==='find'?'Retrouver une valeur':'Enregistrer une valeur';$('submit').textContent=$('title').textContent;$('status').textContent='';$('result').hidden=true}));
function callBackend(method,key,value){
  return new Promise((resolve,reject)=>{
    const popup=window.open(BACKEND+'/bridge','cle-valeur-auth','popup,width=520,height=650');
    if(!popup){reject(new Error('La fenêtre de connexion a été bloquée. Autorisez les fenêtres contextuelles pour ce site.'));return}
    const id=crypto.randomUUID();let finished=false;
    function cleanup(){window.removeEventListener('message',onMessage);clearInterval(poll);clearTimeout(timeout)}
    function fail(message){if(finished)return;finished=true;cleanup();try{popup.close()}catch{}reject(new Error(message))}
    function onMessage(event){if(event.origin!==BACKEND||event.source!==popup||!event.data)return;if(event.data.type==='kv-ready'){popup.postMessage({type:'kv-request',id,method,key,...(method==='POST'?{value}:{})},BACKEND)}else if(event.data.type==='kv-response'&&event.data.id===id){finished=true;cleanup();try{popup.close()}catch{};event.data.ok?resolve(event.data.body):reject(new Error(event.data.body?.error||'La requête a échoué.'))}}
    window.addEventListener('message',onMessage);
    const poll=setInterval(()=>{if(popup.closed)fail('La fenêtre de connexion a été fermée avant la fin.')},500);
    const timeout=setTimeout(()=>fail('La connexion a expiré. Vérifiez vos accès et réessayez.'),180000);
  });
}
$('form').addEventListener('submit',async event=>{event.preventDefault();$('result').hidden=true;$('status').textContent='Connectez-vous à ChatGPT dans la fenêtre ouverte si nécessaire.';const key=$('key').value;const value=$('value').value;if(!key.length){$('status').textContent='Saisissez une clé.';return}$('submit').disabled=true;try{const result=await callBackend(mode==='find'?'GET':'POST',key,value);if(mode==='find'){lastValue=result.value;$('output').textContent=lastValue||'(valeur vide)';let date=result.createdAt?new Date(result.createdAt).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'}):'date indisponible';$('meta').textContent=`Créé par ${result.creatorFirstName||'auteur indisponible'} · ${date}`;$('result').hidden=false;$('status').textContent=''}else{$('status').textContent='La paire clé / valeur a bien été enregistrée.';$('value').value=''}}catch(error){$('status').textContent=error.message}finally{$('submit').disabled=false}});
$('copy').addEventListener('click',()=>navigator.clipboard.writeText(lastValue).then(()=>$('status').textContent='Valeur copiée.').catch(()=>$('status').textContent='Copie impossible.'));
function stopScan(){cancelAnimationFrame(frame);stream?.getTracks().forEach(track=>track.stop());stream=null;$('video').srcObject=null}
$('close-scan').addEventListener('click',()=>$('scanner').close());$('scanner').addEventListener('close',stopScan);
$('scan').addEventListener('click',async()=>{try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('Caméra indisponible sur cet appareil.');$('scanner').showModal();stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});if(!$('scanner').open){stopScan();return}const v=$('video');v.srcObject=stream;await v.play();const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});function loop(){if(!$('scanner').open)return;if(v.readyState>=2&&v.videoWidth){canvas.width=v.videoWidth;canvas.height=v.videoHeight;ctx.drawImage(v,0,0);const img=ctx.getImageData(0,0,canvas.width,canvas.height);const code=jsQR(img.data,img.width,img.height);if(code){$('key').value=code.data;$('scanner').close();$('status').textContent='QR code lu. Vérifiez la clé puis continuez.';return}}frame=requestAnimationFrame(loop)}loop()}catch(error){if($('scanner').open)$('scanner').close();$('status').textContent=error.message||'Impossible d’ouvrir la caméra.'}});
