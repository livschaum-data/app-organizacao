/*
 * Sincronização: Supabase, cópias de ações e medidas, conta e recuperação de senha.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraSync = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createSync(deps) {
    const {
      getState, setState, getSession, setSession, getSupabaseClient, setSupabaseClient,
      getSyncTimer, setSyncTimer, getSyncKind, setSyncKind, getSyncMessage, setSyncMessage,
      getSaving, setSaving, getSaveAgain, setSaveAgain, getRecoveryMode, setRecoveryMode,
      getPendingRecovery, setPendingRecovery, getLastAutoSyncAt, setLastAutoSyncAt,
      getLocalRevision, $, stamp, toast, render, mergeState, writeStoredState,
      writeMeasurementsBackup, LAST_SYNC_KEY, PENDING_KEY,
    } = deps;

  function configured() { const c=window.ANCORA_SUPABASE;return Boolean(window.supabase?.createClient&&c?.url&&c?.anonKey); }
  function configureSupabase() {
    if(!configured()){setSyncStatus('offline','Configure o Supabase para sincronizar entre dispositivos.');return false;}
    if(!getSupabaseClient()){const c=window.ANCORA_SUPABASE;setSupabaseClient(window.supabase.createClient(c.url,c.anonKey));}
    return true;
  }
  function setSyncStatus(kind,message) {
    setSyncKind(kind);setSyncMessage(message);
    const el=$('#sync-indicator');el.className=`sync-indicator ${kind}`;$('#sync-label').textContent=message;
    $('#account-status').textContent=message;
    ['sync-now','sync-download','sync-upload'].forEach(id=>{$(`#${id}`).disabled=kind==='syncing';});
    updateSyncSummary();
  }
  function updateSyncSummary() {
    const labels={offline:'Desconectada',syncing:'Sincronizando',online:'Conectada',error:'Pendente'};
    $('#sync-detail-status').textContent=configured()?labels[getSyncKind()]||'Verificando':'Não configurada';
    const last=localStorage.getItem(LAST_SYNC_KEY);
    $('#sync-detail-last').textContent=last?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(last)):'Ainda não confirmada';
    $('#sync-detail-account').textContent=getSession()?.user?.email||'Nenhuma conta conectada';
    $('#sync-detail-pending').textContent=localStorage.getItem(PENDING_KEY)?'Aguardando confirmação':'Nenhuma pendente';
  }
  async function readRemote() {
    const c=window.ANCORA_SUPABASE;
    const {data,error}=await getSupabaseClient().from(c.table).select('data,updated_at').eq('user_id',getSession().user.id).eq('id',c.recordId).maybeSingle();
    if(error)throw error;return data;
  }
  // As ações têm uma cópia em outro registro: clientes antigos ainda abertos
  // podem regravar o registro principal sem conhecer o campo "actions".
  function actionRecordId(){return `${window.ANCORA_SUPABASE.recordId}-acoes`;}
  async function readActionBackup(){
    const c=window.ANCORA_SUPABASE;
    const {data,error}=await getSupabaseClient().from(c.table).select('data,updated_at').eq('user_id',getSession().user.id).eq('id',actionRecordId()).maybeSingle();
    if(error)throw error;return data;
  }
  function actionBackupData(){return {version:getState().version,actions:getState().actions,actionAreas:getState().actionAreas,leisureTypes:getState().leisureTypes,leisureEpisodes:getState().leisureEpisodes};}
  async function syncActionBackup(initialBackup){
    let backup=initialBackup;
    for(let attempt=0;attempt<7;attempt++){
      setState(mergeState(getState(),backup?.data||{},{actionBackup:true}));
      const data=actionBackupData();
      if(backup&&JSON.stringify(data)===JSON.stringify(backup.data))return;
      const updatedAt=new Date(Math.max(Date.now(),(Date.parse(backup?.updated_at||'')||0)+1)).toISOString();
      const c=window.ANCORA_SUPABASE;
      const query=getSupabaseClient().from(c.table);
      const result=backup
        ?await query.update({data,updated_at:updatedAt}).eq('user_id',getSession().user.id).eq('id',actionRecordId()).eq('updated_at',backup.updated_at).select('updated_at').maybeSingle()
        :await query.insert({user_id:getSession().user.id,id:actionRecordId(),data,updated_at:updatedAt}).select('updated_at').maybeSingle();
      if(result.error?.code==='23505'){backup=await readActionBackup();continue;}
      if(result.error)throw result.error;
      if(result.data)return;
      backup=await readActionBackup();
    }
    throw new Error('As ações mudaram em outro aparelho. Tente sincronizar novamente.');
  }
  // As medidas também têm uma cópia separada: clientes antigos que ainda não
  // conhecem o campo "measurements" podem regravar o registro principal e apagá-las.
  function measurementBackupRecordId(){return `${window.ANCORA_SUPABASE.recordId}-medidas`;}
  async function readMeasurementBackup(){
    const c=window.ANCORA_SUPABASE;
    const {data,error}=await getSupabaseClient().from(c.table).select('data,updated_at').eq('user_id',getSession().user.id).eq('id',measurementBackupRecordId()).maybeSingle();
    if(error)throw error;return data;
  }
  function measurementBackupData(){return {version:getState().version,measurements:getState().measurements||[],measurementsImportedAt:getState().measurementsImportedAt||''};}
  function mergeMeasurementBackup(data){
    const incoming=Array.isArray(data?.measurements)?data.measurements:[];
    if(!incoming.length&&typeof data?.measurementsImportedAt!=='string')return false;
    const map=new Map((getState().measurements||[]).filter(item=>item&&typeof item.id==='string').map(item=>[item.id,item]));
    let changed=false;
    for(const item of incoming){
      if(!item||typeof item.id!=='string')continue;
      const existing=map.get(item.id);
      if(!existing){map.set(item.id,structuredClone(item));changed=true;continue;}
      if((item.updatedAt||'')>(existing.updatedAt||'')){map.set(item.id,structuredClone(item));changed=true;}
    }
    if(typeof data?.measurementsImportedAt==='string'&&data.measurementsImportedAt>(getState().measurementsImportedAt||'')){getState().measurementsImportedAt=data.measurementsImportedAt;changed=true;}
    if(changed)getState().measurements=[...map.values()];
    return changed;
  }
  async function syncMeasurementBackup(initialBackup){
    let backup=initialBackup;
    for(let attempt=0;attempt<7;attempt++){
      mergeMeasurementBackup(backup?.data||{});
      const data=measurementBackupData();
      if(backup&&JSON.stringify(data)===JSON.stringify(backup.data))return;
      const updatedAt=new Date(Math.max(Date.now(),(Date.parse(backup?.updated_at||'')||0)+1)).toISOString();
      const c=window.ANCORA_SUPABASE,query=getSupabaseClient().from(c.table);
      const result=backup
        ?await query.update({data,updated_at:updatedAt}).eq('user_id',getSession().user.id).eq('id',measurementBackupRecordId()).eq('updated_at',backup.updated_at).select('updated_at').maybeSingle()
        :await query.insert({user_id:getSession().user.id,id:measurementBackupRecordId(),data,updated_at:updatedAt}).select('updated_at').maybeSingle();
      if(result.error?.code==='23505'){backup=await readMeasurementBackup();continue;}
      if(result.error)throw result.error;
      if(result.data)return;
      backup=await readMeasurementBackup();
    }
    throw new Error('As medidas mudaram em outro aparelho. Tente sincronizar novamente.');
  }
  async function pushSync(successMessage='Sincronizado com a nuvem') {
    if(!configureSupabase()||!getSession()?.user)return false;
    if(getSaving()){setSaveAgain(true);return false;} setSaving(true);setSyncStatus('syncing','Sincronizando…');
    try {
      do {
        setSaveAgain(false);let committed=false;
        for(let attempt=0;attempt<7&&!committed;attempt++) {
          const revisionAtStart=getLocalRevision();
          const [remote,actionBackup,measurementBackup]=await Promise.all([readRemote(),readActionBackup(),readMeasurementBackup()]),remoteJson=JSON.stringify(remote?.data||{});
          setState(mergeState(mergeState(getState(),remote?.data||{}),actionBackup?.data||{},{actionBackup:true}));
          mergeMeasurementBackup(measurementBackup?.data||{});
          await syncActionBackup(actionBackup);
          await syncMeasurementBackup(measurementBackup);
          try{writeStoredState(getState());}catch(storageError){console.warn('Não foi possível gravar o estado local durante a sincronização; seguindo com a nuvem.',storageError);}
          writeMeasurementsBackup();
          if(remote&&JSON.stringify(getState())===remoteJson){
            committed=true;
            if(getLocalRevision()!==revisionAtStart)setSaveAgain(true);
            break;
          }
          const updatedAt=new Date(Math.max(Date.now(),(Date.parse(remote?.updated_at||'')||0)+1)).toISOString();
          let result;
          if(remote) result=await getSupabaseClient().from(window.ANCORA_SUPABASE.table).update({data:getState(),updated_at:updatedAt}).eq('user_id',getSession().user.id).eq('id',window.ANCORA_SUPABASE.recordId).eq('updated_at',remote.updated_at).select('updated_at').maybeSingle();
          else result=await getSupabaseClient().from(window.ANCORA_SUPABASE.table).insert({user_id:getSession().user.id,id:window.ANCORA_SUPABASE.recordId,data:getState(),updated_at:updatedAt}).select('updated_at').maybeSingle();
          if(result.error?.code==='23505')continue;if(result.error)throw result.error;if(!result.data)continue;committed=true;
          if(getLocalRevision()!==revisionAtStart)setSaveAgain(true);
        }
        if(!committed)throw new Error('Os dados mudaram em outro aparelho. Tente sincronizar novamente.');
        try { render(); } catch(renderError) { console.error('Falha ao atualizar a tela após sincronizar:',renderError); }
      } while(getSaveAgain());
      try {localStorage.removeItem(PENDING_KEY);localStorage.setItem(LAST_SYNC_KEY,stamp());} catch {}
      setSyncStatus('online',successMessage);return true;
    } catch(error) { console.error('Falha na sincronização:',error);try{localStorage.setItem(PENDING_KEY,getSession().user.id);}catch{}setSyncStatus('error',`Pendente: ${error.message||'falha na conexão'}`);toast('A alteração ficou neste aparelho, mas ainda não foi confirmada na nuvem.');return false; }
    finally {setSaving(false);}
  }
  async function pullSync() {
    if(!configureSupabase()||!getSession()?.user)return false;
    setSyncStatus('syncing','Baixando dados da nuvem...');
    try {
      const [remote,actionBackup,measurementBackup]=await Promise.all([readRemote(),readActionBackup(),readMeasurementBackup()]);
      if(!remote&&!actionBackup&&!measurementBackup){setSyncStatus('online','Ainda não há dados na nuvem para baixar.');return true;}
      setState(mergeState(mergeState(getState(),remote?.data||{}),actionBackup?.data||{},{actionBackup:true}));
      mergeMeasurementBackup(measurementBackup?.data||{});
      try{writeStoredState(getState());}catch(storageError){console.warn('Não foi possível gravar o estado local durante a sincronização; seguindo com a nuvem.',storageError);}
      writeMeasurementsBackup();
      if(JSON.stringify(getState())!==JSON.stringify(remote?.data||{})||JSON.stringify(actionBackupData())!==JSON.stringify(actionBackup?.data||{})||JSON.stringify(measurementBackupData())!==JSON.stringify(measurementBackup?.data||{})){
        localStorage.setItem(PENDING_KEY,getSession().user.id);
        scheduleSync();
      }
      localStorage.setItem(LAST_SYNC_KEY,stamp());try{render();}catch(renderError){console.error('Falha ao atualizar a tela após baixar dados:',renderError);}
      setSyncStatus('online','Dados da nuvem baixados e mesclados.');return true;
    } catch(error){console.error('Falha ao baixar dados:',error);setSyncStatus('error',`Não foi possível baixar: ${error.message||'verifique sua conexão'}`);return false;}
  }
  function scheduleSync() { if(!getSession()?.user)return;clearTimeout(getSyncTimer());setSyncTimer(setTimeout(pushSync,900)); }
  function refreshFromCloud(){
    if(!getSession()?.user||getSaving()||document.hidden||Date.now()-getLastAutoSyncAt()<2000)return;
    setLastAutoSyncAt(Date.now());
    pushSync();
  }
  async function connectAccount(signUp=false) {
    if(!configureSupabase()){updateAccountDialog();return;}
    const email=$('#account-email').value.trim(),password=$('#account-password').value;
    if(!email||!password){toast('Preencha seu e-mail e sua senha.');return;}
    try {
      const response=signUp?await getSupabaseClient().auth.signUp({email,password}):await getSupabaseClient().auth.signInWithPassword({email,password});
      if(response.error)throw response.error;
      setSession(response.data.session);
      if(!getSession()){$('#account-status').textContent='Conta criada. Confirme o e-mail e depois entre.';return;}
      await pushSync();updateAccountDialog();toast('Conta conectada.');
    } catch(error){$('#account-status').textContent=error.message||'Não foi possível conectar.';}
  }
  function recoveryRequested(){
    try {
      const hash=new URLSearchParams(location.hash.replace(/^#/,'')),query=new URLSearchParams(location.search);
      return hash.get('type')==='recovery'||query.get('type')==='recovery';
    } catch { return false; }
  }
  function enterRecoveryMode() {
    setPendingRecovery(false);setRecoveryMode(true);
    $('#recovery-password').value='';$('#recovery-password-confirm').value='';
    try { const url=new URL(location.href);url.hash='';url.searchParams.delete('type');history.replaceState(null,'',url.toString()); } catch {}
    updateAccountDialog();
    if(!$('#account-dialog').open)$('#account-dialog').showModal();
    setTimeout(()=>$('#recovery-password').focus(),50);
  }
  async function setNewPassword() {
    if(!configureSupabase()||!getSession()?.user)return;
    const password=$('#recovery-password').value,confirmation=$('#recovery-password-confirm').value;
    if(password.length<6){$('#account-status').textContent='A nova senha precisa ter pelo menos 6 caracteres.';$('#recovery-password').focus();return;}
    if(password!==confirmation){$('#account-status').textContent='As senhas não conferem.';$('#recovery-password-confirm').focus();return;}
    const button=$('#save-password');button.disabled=true;
    try {
      const {error}=await getSupabaseClient().auth.updateUser({password});if(error)throw error;
      setRecoveryMode(false);$('#recovery-password').value='';$('#recovery-password-confirm').value='';
      updateAccountDialog();
      await pushSync('Senha atualizada.');
      toast('Senha atualizada. Você continua conectado.');
    } catch(error){$('#account-status').textContent=error.message||'Não foi possível atualizar a senha.';}
    finally {button.disabled=false;}
  }
  async function cancelRecovery() {
    setRecoveryMode(false);
    try { await getSupabaseClient()?.auth.signOut(); } catch {}
    setSession(null);setSyncStatus('offline','Somente neste aparelho');updateAccountDialog();
    toast('Recuperação cancelada. Você saiu da conta.');
  }
  async function requestPasswordReset() {
    if(!configureSupabase()){updateAccountDialog();return;}
    const email=$('#account-email').value.trim();
    if(!email){$('#account-status').textContent='Informe seu e-mail para receber o link de recuperação.';$('#account-email').focus();return;}
    const button=$('#forgot-password');button.disabled=true;
    try {
      const {error}=await getSupabaseClient().auth.resetPasswordForEmail(email,{redirectTo:`${location.origin}${location.pathname}`});
      if(error)throw error;
      $('#account-status').textContent='Enviamos um link de recuperação para o seu e-mail. Confira também a caixa de spam.';
      toast('Link de recuperação enviado.');
    } catch(error){$('#account-status').textContent=error.message||'Não foi possível enviar o link de recuperação.';}
    finally {button.disabled=false;}
  }
  function updateAccountDialog() {
    const ready=configured(),logged=Boolean(getSession()?.user),recovering=getRecoveryMode()&&logged;
    $('#account-fields').classList.toggle('hidden',logged||!ready);
    $('#recovery-fields').classList.toggle('hidden',!recovering);
    $('#connected-actions').classList.toggle('hidden',!logged||recovering);
    $('#account-status').textContent=!ready?'Configure o Supabase para sincronizar este aplicativo.':recovering?'Link de recuperação reconhecido. Escolha uma nova senha.':getSyncMessage();
    updateSyncSummary();
  }
  async function initializeSync() {
    setPendingRecovery(recoveryRequested());
    if(!configureSupabase()){setSyncStatus('offline','Somente neste aparelho');return;}
    const inRecovery=()=>getRecoveryMode()||getPendingRecovery();
    getSupabaseClient().auth.onAuthStateChange((event,newSession)=>{
      setSession(newSession);
      if(event==='PASSWORD_RECOVERY'||(inRecovery()&&getSession()?.user)){enterRecoveryMode();return;}
      if(getRecoveryMode()||event==='INITIAL_SESSION')return;
      if(getSession()?.user)pushSync();else setSyncStatus('offline','Somente neste aparelho');
      updateAccountDialog();
    });
    try {
      const {data,error}=await getSupabaseClient().auth.getSession();if(error)throw error;setSession(data.session);
      if(getSession()?.user&&inRecovery())enterRecoveryMode();
      else if(getSession()?.user){await pushSync();updateAccountDialog();}
      else if(getPendingRecovery()){setPendingRecovery(false);setSyncStatus('offline','Link de recuperação inválido ou expirado.');}
      else setSyncStatus('offline','Somente neste aparelho');
    } catch(error){console.error('Não foi possível iniciar sincronização:',error);setSyncStatus('error','Salvo neste aparelho · nuvem indisponível');}
    updateAccountDialog();
  }


    return {
      configured,
      configureSupabase,
      setSyncStatus,
      updateSyncSummary,
      readRemote,
      actionRecordId,
      readActionBackup,
      actionBackupData,
      syncActionBackup,
      measurementBackupRecordId,
      readMeasurementBackup,
      measurementBackupData,
      mergeMeasurementBackup,
      syncMeasurementBackup,
      pushSync,
      pullSync,
      scheduleSync,
      refreshFromCloud,
      connectAccount,
      recoveryRequested,
      enterRecoveryMode,
      setNewPassword,
      cancelRecovery,
      requestPasswordReset,
      updateAccountDialog,
      initializeSync,
    };
  }

  return { createSync };
});
