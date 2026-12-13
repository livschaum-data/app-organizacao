/*
 * Eventos de sincronização e conta.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraSyncEvents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function bindSyncEvents(deps) {
    const {
      getSupabaseClient, getSession, setSession, $, updateAccountDialog, connectAccount,
      requestPasswordReset, setNewPassword, cancelRecovery, pushSync, pullSync,
      setSyncStatus, toast,
    } = deps;

  $('#sync-indicator').onclick=()=>{updateAccountDialog();$('#account-dialog').showModal();};
  $('#account-form').addEventListener('submit',e=>e.preventDefault());$('#sign-up').onclick=()=>connectAccount(true);$('#sign-in').onclick=()=>connectAccount(false);
  $('#forgot-password').onclick=requestPasswordReset;$('#save-password').onclick=setNewPassword;$('#cancel-recovery').onclick=cancelRecovery;
  $('#sync-now').onclick=()=>pushSync();
  $('#sync-download').onclick=()=>pullSync();
  $('#sync-upload').onclick=()=>pushSync('Dados enviados para a nuvem.');
  $('#sign-out').onclick=async()=>{try{const {error}=await getSupabaseClient().auth.signOut();if(error)throw error;setSession(null);setSyncStatus('offline','Somente neste aparelho');updateAccountDialog();toast('Você saiu da conta.');}catch(error){toast(error.message||'Não foi possível sair da conta.');}};
  }

  return { bindSyncEvents };
});
