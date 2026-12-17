// Build an editable reel only from text. Do not import markup, credentials or external assets.
function buildPosentReel(data) {
  const safe = (s,n) => typeof s==='string' && s.trim() && s.length<=n && !/[<>\u0000-\u001f]/.test(s);
  if (data?.type!=='posent.reel.v1' || !/^[a-f0-9]{24}$/i.test(data.id) ||
      !safe(data.name,200) || !safe(data.topic,200) || !Array.isArray(data.script) ||
      data.script.length!==3 || !data.script.every(s=>safe(s,200))) {
    throw new Error('Selecciona un guion válido descargado desde POSENT.');
  }
  const name = data.name.trim().slice(0,24);
  const cards = [
    ['¿Qué buscas?',name,'Ver opciones'],
    ['Observa','Compara','Elige'],
    [name,'Escríbenos','Consulta disponibilidad']
  ];
  return {
    title:data.topic, campaignId:data.id, motionStyle:'editorial',aspectRatio:'9:16',
    scenes:data.script.map((script,i)=>({
      id:i+1,script,graphicType:['cinematic_chat','editorial_steps','editorial_end'][i],
      duration:Math.max(3500,Math.min(14000,script.trim().split(/\s+/).length*390+520)),
      bannerTop:cards[i][0],bannerHighlight:cards[i][1],card1:cards[i][0],card2:cards[i][1],card3:cards[i][2],
      sfx:'none',sfxBeat2:'none',sfxBeat3:'none',visualDecision:'svg_25d'
    }))
  };
}
if (typeof module!=='undefined') module.exports = {buildPosentReel};
if (typeof document!=='undefined') {
  const input=document.getElementById('posent-brief');
  input?.addEventListener('change',async()=>{
    const file=input.files?.[0];
    if (!file) return;
    input.disabled=true;
    try {
      if (file.size>12000) throw Error('El archivo excede el tamaño de un guion.');
      const reel=buildPosentReel(JSON.parse(await file.text()));
      if (!window.confirm('Se reemplazará la línea de tiempo actual por tres escenas de POSENT. ¿Continuar?')) return;
      const brand=document.getElementById('gemini-brand-input')?.value.trim() || currentConfig.brand || '';
      await showGeneratedClip(reel,{motionStyle:'editorial',topic:reel.title,aspectRatio:'9:16',brand,
        domain:currentConfig.domain || '',subStyle:'hl-clean-white',localBrief:true});
    } catch (error) {
      showStudioToast(error instanceof SyntaxError ? 'El guion debe ser un archivo JSON válido.' : error.message,5000);
    } finally {
      input.value='';
      input.disabled=false;
    }
  });
}
