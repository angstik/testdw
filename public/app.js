'use strict';
const APP_VERSION='1.3.0';
const BACKEND='https://cle-valeur-qr.weden67.chatgpt.site';
const $=id=>document.getElementById(id);
let mode='find', installPrompt=null, stream=null, frame=0, lastValue='', foundEntry=null;
if('serviceWorker' in navigator)navigator.serviceWorker.register('/testdw/sw.js',{updateViaCache:'none'}).catch(()=>{});
let updateAvailable=false;
$('version').addEventListener('click',async()=>{const info=$('version-status');if(!navigator.onLine){info.textContent='Connexion nécessaire pour vérifier les mises à jour.';return}try{if(updateAvailable){info.textContent='Installation de la mise à jour…';const reg=await navigator.serviceWorker.getRegistration('/testdw/');if(reg){const previous=navigator.serviceWorker.controller;await reg.update();if(reg.waiting)reg.waiting.postMessage({type:'SKIP_WAITING'});if(reg.installing){await new Promise((resolve,reject)=>{const worker=reg.installing;const timer=setTimeout(()=>reject(new Error('La mise à jour prend trop de temps.')),15000);const check=()=>{if(worker.state==='activated'){clearTimeout(timer);resolve()}else if(worker.state==='redundant'){clearTimeout(timer);reject(new Error('La mise à jour a échoué.'))}};worker.addEventListener('statechange',check);check()})}if(previous && navigator.serviceWorker.controller===previous && reg.waiting)throw new Error('La mise à jour sera appliquée à la prochaine ouverture.')}location.reload();return}info.textContent='Vérification en cours…';const response=await fetch('/testdw/version.json',{cache:'no-store'});if(!response.ok)throw new Error('Vérification indisponible.');const remote=await response.json();if(typeof remote.version!=='string')throw new Error('Version distante invalide.');if(remote.version===APP_VERSION){info.textContent='Vous utilisez la dernière version.'}else{updateAvailable=true;$('version').textContent='Mise à jour disponible — actualiser';info.textContent='Cliquez à nouveau pour installer la mise à jour.'}}catch(error){info.textContent=error.message||'Impossible de vérifier la mise à jour.'}});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;$('install').hidden=false});
$('install').addEventListener('click',async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('install').hidden=true}});
document.querySelectorAll('.tab').forEach(button=>button.addEventListener('click',()=>{mode=button.dataset.tab;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b===button));$('value-area').hidden=mode!=='create';$('title').textContent=mode==='find'?'Retrouver une valeur':'Enregistrer une valeur';$('submit').textContent=$('title').textContent;$('status').textContent='';$('result').hidden=true}));
function callBackend(method,key,value,deleteOptions={}){
  return new Promise((resolve,reject)=>{
    const popup=window.open(BACKEND+'/bridge','cle-valeur-auth','popup,width=520,height=650');
    if(!popup){reject(new Error('La fenêtre de connexion a été bloquée. Autorisez les fenêtres contextuelles pour ce site.'));return}
    const id=crypto.randomUUID();let finished=false;
    function cleanup(){window.removeEventListener('message',onMessage);clearInterval(poll);clearTimeout(timeout)}
    function fail(message){if(finished)return;finished=true;cleanup();try{popup.close()}catch{}reject(new Error(message))}
    function onMessage(event){if(event.origin!==BACKEND||event.source!==popup||!event.data)return;if(event.data.type==='kv-ready'){popup.postMessage({type:'kv-request',id,method,key,...(method==='POST'?{value}:method==='DELETE'?deleteOptions:{})},BACKEND)}else if(event.data.type==='kv-response'&&event.data.id===id){finished=true;cleanup();try{popup.close()}catch{};event.data.ok?resolve(event.data.body):reject(new Error(event.data.body?.error||'La requête a échoué.'))}}
    window.addEventListener('message',onMessage);
    const poll=setInterval(()=>{if(popup.closed)fail('La fenêtre de connexion a été fermée avant la fin.')},500);
    const timeout=setTimeout(()=>fail('La connexion a expiré. Vérifiez vos accès et réessayez.'),180000);
  });
}
$('form').addEventListener('submit',async event=>{event.preventDefault();$('result').hidden=true;foundEntry=null;$('status').textContent='Connectez-vous à ChatGPT dans la fenêtre ouverte si nécessaire.';const key=$('key').value;const value=$('value').value;if(!key.length){$('status').textContent='Saisissez une clé.';return}$('submit').disabled=true;try{const result=await callBackend(mode==='find'?'GET':'POST',key,value);if(mode==='find'){lastValue=result.value;foundEntry={...result,key};const image=/^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/i.test(lastValue);$('image-preview').hidden=!image;if(image)$('image-preview').src=lastValue;else $('image-preview').removeAttribute('src');$('output').textContent=lastValue||'(valeur vide)';let date=result.createdAt?new Date(result.createdAt).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'}):'date indisponible';$('meta').textContent=`Créé par ${result.creatorFirstName||'auteur indisponible'} · ${date}`;$('result').hidden=false;$('status').textContent=''}else{$('status').textContent='La paire clé / valeur a bien été enregistrée.';$('value').value='';$('image').value=''}}catch(error){$('status').textContent=error.message}finally{$('submit').disabled=false}});

let imageJob=0;
function readAsDataURL(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Impossible de lire cette image.'));reader.readAsDataURL(blob)})}
async function fitImage(file){
  if(!['image/png','image/jpeg','image/gif','image/webp'].includes(file.type))throw new Error('Choisissez une image PNG, JPEG, GIF ou WebP.');
  const original=await readAsDataURL(file);
  if(original.length<=1000000)return {data:original,resized:false};
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=url;await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Impossible de décoder cette image.'))});
    let scale=Math.min(1,2048/Math.max(image.naturalWidth,image.naturalHeight));
    for(let attempt=0;attempt<20;attempt++){
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(image.naturalWidth*scale));canvas.height=Math.max(1,Math.floor(image.naturalHeight*scale));
      const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Redimensionnement indisponible sur cet appareil.');ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/webp',0.82);
      if(data.length<=1000000)return {data,resized:true};
      if(canvas.width===1&&canvas.height===1)break;scale*=0.75;
    }
    throw new Error('Impossible de réduire cette image sous la limite de 1 Mo.');
  }finally{URL.revokeObjectURL(url)}
}
async function applyImage(file){
  const job=++imageJob;$('submit').disabled=true;$('status').textContent='Préparation de l’image…';
  try{const result=await fitImage(file);if(job!==imageJob)return;$('value').value=result.data;$('status').textContent=result.resized?'Image redimensionnée et convertie en base64.':'Image convertie en base64.'}
  catch(error){if(job===imageJob){$('status').textContent=error.message||'Impossible de préparer cette image.';$('image').value=''}}
  finally{if(job===imageJob)$('submit').disabled=false}
}
$('image').addEventListener('change',()=>{const file=$('image').files[0];if(file)applyImage(file)});
document.addEventListener('paste',event=>{if(mode!=='create')return;const image=Array.from(event.clipboardData?.items||[]).find(item=>item.kind==='file'&&item.type.startsWith('image/'));if(!image)return;const file=image.getAsFile();if(file){event.preventDefault();applyImage(file)}});
$('paste-image').addEventListener('click',async()=>{try{if(!navigator.clipboard?.read)throw new Error('Collez dans le champ Valeur avec Ctrl+V ou un appui long.');const items=await navigator.clipboard.read();for(const item of items){const type=item.types.find(type=>['image/png','image/jpeg','image/gif','image/webp'].includes(type));if(type){await applyImage(await item.getType(type));return}}throw new Error('Aucune image compatible dans le presse-papiers.')}catch(error){$('status').textContent=error.name==='NotAllowedError'?'Autorisez l’accès au presse-papiers ou collez dans le champ Valeur.':error.message}});
$('delete').addEventListener('click',()=>{if(!foundEntry)return;$('other-warning').hidden=true;$('confirm-first').hidden=false;$('confirm-delete').showModal()});
$('cancel-delete').addEventListener('click',()=>$('confirm-delete').close());
$('cancel-other').addEventListener('click',()=>$('confirm-delete').close());
$('confirm-first').addEventListener('click',()=>{if(!foundEntry)return;if(!foundEntry.isOwner){$('other-title').textContent=foundEntry.ownerKnown ? `🫵 Ce n’est pas à vous${foundEntry.creatorFirstName ? ' : '+foundEntry.creatorFirstName : ''} !` : '🫵 Auteur non identifié !';$('other-warning').hidden=false;$('confirm-first').hidden=true}else deleteEntry(false)});
$('confirm-other').addEventListener('click',()=>deleteEntry(true));
async function deleteEntry(confirmedOther){const entry=foundEntry;if(!entry)return;$('confirm-delete').close();$('submit').disabled=true;$('status').textContent='Connectez-vous à ChatGPT dans la fenêtre ouverte si nécessaire.';try{await callBackend('DELETE',entry.key,undefined,{confirmed:true,confirmedOther,expectedCreatedAt:entry.createdAt});$('result').hidden=true;foundEntry=null;$('status').textContent='La paire a été supprimée.'}catch(error){$('status').textContent=error.message}finally{$('submit').disabled=false}}
$('copy').addEventListener('click',()=>navigator.clipboard.writeText(lastValue).then(()=>$('status').textContent='Valeur copiée.').catch(()=>$('status').textContent='Copie impossible.'));
function stopScan(){cancelAnimationFrame(frame);stream?.getTracks().forEach(track=>track.stop());stream=null;$('video').srcObject=null}
$('close-scan').addEventListener('click',()=>$('scanner').close());$('scanner').addEventListener('close',stopScan);
$('scan').addEventListener('click',async()=>{try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('Caméra indisponible sur cet appareil.');$('scanner').showModal();stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});if(!$('scanner').open){stopScan();return}const v=$('video');v.srcObject=stream;await v.play();const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});function loop(){if(!$('scanner').open)return;if(v.readyState>=2&&v.videoWidth){canvas.width=v.videoWidth;canvas.height=v.videoHeight;ctx.drawImage(v,0,0);const img=ctx.getImageData(0,0,canvas.width,canvas.height);const code=jsQR(img.data,img.width,img.height);if(code){$('key').value=code.data;$('scanner').close();$('status').textContent='QR code lu. Vérifiez la clé puis continuez.';return}}frame=requestAnimationFrame(loop)}loop()}catch(error){if($('scanner').open)$('scanner').close();$('status').textContent=error.message||'Impossible d’ouvrir la caméra.'}});
