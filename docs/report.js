(() => {
  'use strict';
  const it=document.documentElement.lang==='it';
  const t=(a,b)=>it?a:b;
  const by=id=>document.getElementById(id);
  const form=by('bug-form'), status=by('report-status');
  const clean=id=>by(id).value.trim();
  form.hidden=false;
  function report(){
    if(!form.reportValidity())return null;
    const platform=clean('platform'),category=clean('category');
    const version=clean('version')||t('Non indicata','Not provided'),device=clean('device')||t('Non indicato','Not provided');
    const desc=clean('description'),steps=clean('steps')||t('Non indicati','Not provided');
    if(!desc){by('description').focus();status.textContent=t('Descrivi il problema.','Describe the issue.');return null;}
    const subject=`1907+ · ${category} · ${platform}`;
    const body=[`${t('Piattaforma','Platform')}: ${platform}`,`${t('Versione / build','Version / build')}: ${version}`,`${t('Dispositivo','Device')}: ${device}`,`${t('Tipo','Type')}: ${category}`,'',`${t('Descrizione','Description')}:`,desc,'',`${t('Passaggi','Steps')}:`,steps].join('\n');
    return {subject,body};
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();const r=report();if(!r)return;
    status.textContent=t('Si apre il programma email. Controlla la segnalazione e inviala tu.','Your email app will open. Review the report and send it yourself.');
    window.location.href=`mailto:support@1907plus.com?subject=${encodeURIComponent(r.subject)}&body=${encodeURIComponent(r.body)}`;
  });
  by('copy-report').addEventListener('click',async()=>{
    const r=report();if(!r)return;
    try{if(!navigator.clipboard)throw new Error('clipboard');await navigator.clipboard.writeText(`${r.subject}\n\n${r.body}`);status.textContent=t('Segnalazione copiata. Incollala in una email.','Report copied. Paste it into an email.');}
    catch{
      // No server, local storage, or clipboard claim when manual copying is needed.
      let field=by('manual-copy');if(!field){field=document.createElement('textarea');field.id='manual-copy';field.readOnly=true;field.rows=7;field.setAttribute('aria-label',t('Testo da copiare','Text to copy'));status.after(field);}
      field.value=`${r.subject}\n\n${r.body}`;field.focus();field.select();status.textContent=t('Copia manualmente il testo selezionato.','Copy the selected text manually.');
    }
  });
})();
