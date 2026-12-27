(() => {
  const byId=id=>document.getElementById(id);
  const keys=['theme','minimal','gz_tracked','lm_reminds','sol_reminds','sixflow.records','matrix-sixyao-history-v1','matrix-flying-stars-v2','matrix-house-prototype-v1'];
  const note=k=>/^cal_note_\d{4}-\d{2}-\d{2}$/.test(k);
  const allowed=k=>keys.includes(k)||note(k);
  function canReload(){
    const editing=Array.from(document.querySelectorAll('iframe')).some(f=>
      f.contentDocument?.querySelector('.modal-overlay.open,input:focus,textarea:focus,[contenteditable=true]:focus'));
    return confirm((editing?'有開啟中的編輯介面。':'')+'重新載入會清除尚未儲存的輸入與起卦進度，繼續？');
  }
  byId('data-tools').onclick=()=>byId('data-dialog').showModal();
  byId('backup').onclick=()=>{
    try{
      const data=Object.fromEntries(Object.keys(localStorage).filter(allowed).map(k=>[k,localStorage.getItem(k)]));
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'matrix-v1',data})],{type:'application/json'}));
      a.download='Matrix-'+new Date().toISOString().slice(0,10)+'.json';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }catch{alert('無法讀取本機資料');}
  };
  byId('restore').onclick=()=>byId('backup-file').click();
  byId('backup-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      const {format,data}=JSON.parse(await file.text());
      if(format!=='matrix-v1'||!data||typeof data!=='object'||Array.isArray(data))throw Error('不是 Matrix 備份');
      const changes=[];
      for(const [k,v] of Object.entries(data)){
        if(!allowed(k)||typeof v!=='string')throw Error('欄位錯誤');
        if(!note(k)&&!['theme','minimal'].includes(k)){
          const value=JSON.parse(v);
          const list=['gz_tracked','sixflow.records','matrix-sixyao-history-v1'].includes(k);
          if(!value||typeof value!=='object'||Array.isArray(value)!==list)throw Error('資料類型錯誤');
          if(list&&value.some(x=>k==='gz_tracked'?typeof x!=='string':!x||typeof x!=='object'))throw Error('記錄格式錯誤');
        }
        const old=localStorage.getItem(k);if(old!==v)changes.push([k,v,old]);
      }
      if(!changes.length)return alert('沒有需要還原的資料');
      if(!confirm('還原 '+changes.length+' 項資料，同名項目會整項取代（包含整份排盤記錄），其餘保留。建議先匯出目前備份。')||!canReload())return;
      const done=[];
      try{for(const entry of changes){localStorage.setItem(entry[0],entry[1]);done.push(entry)}}
      catch(err){for(const [k,,old] of done.reverse())old===null?localStorage.removeItem(k):localStorage.setItem(k,old);throw err;}
      location.reload();
    }catch(err){alert('還原失敗：'+err.message)}
  };
  const updateStatus = document.getElementById('offline-update-status');
  const updateButton = document.getElementById('offline-update');
  const themeButton = document.querySelector('.theme-btn');
  let registration = null, updating = false;
  function markReady() {
    themeButton.classList.add('offline-ready');
    themeButton.title = '離線資源已備妥';
    themeButton.setAttribute('aria-description', '離線資源已備妥');
  }
  function offerUpdate() {
    if (registration.waiting) updateStatus.hidden = false;
  }
  updateButton.addEventListener('click', () => {
    if (!registration?.waiting) return;
    if(!canReload())return;
    updating = true;
    registration.waiting.postMessage({type: 'ACTIVATE_UPDATE'});
  });
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating) location.reload();
  });
  // Cache quietly in the background. Only an available update needs a control.
  navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(reg => {
    registration = reg;
    let lastCheck=Date.now();
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden && Date.now()-lastCheck>3600000){
        lastCheck=Date.now();reg.update().catch(()=>{});
      }
    });
    navigator.serviceWorker.ready.then(active => {
      if (active.scope === reg.scope) markReady();
    });
    function watch(worker) {
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate();
      });
    }
    if (reg.installing) watch(reg.installing);
    reg.addEventListener('updatefound', () => { if (reg.installing) watch(reg.installing); });
    offerUpdate();
  }).catch(error => console.warn('離線快取未完成', error));
})();
// Matrix v61
