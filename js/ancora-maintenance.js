/*
 * Manuten??o de dados importados.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraMaintenance = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createMaintenance(deps) {
    const { getState, canRecalculateTaskHistory, projectValue, recurringTaskProgress, stamp, saveLocal, localStorage } = deps;

    function cleanupDuplicateScreenshotOccurrences(){
      const key='project-recurrence-screenshot-dedupe-v1';
      if(localStorage.getItem(key))return;
      let changed=false;
      for(const project of getState().projects||[]){
        let projectChanged=false;
        for(const task of project.tasks||[]){
          const groups=new Map();
          for(const occurrence of task.occurrences||[]){
            const id=String(occurrence.id||'');
            if(!id.startsWith('screenshot-'))continue;
            if(!groups.has(id))groups.set(id,[]);
            groups.get(id).push(occurrence);
          }
          const remove=new Set();
          for(const [id,items] of groups){
            if(items.length<2)continue;
            const originalDate=id.slice(-10);
            const edited=items.filter(item=>item.date!==originalDate).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
            const keep=edited[0]||items[0];
            for(const item of items)if(item!==keep)remove.add(item);
          }
          if(!remove.size)continue;
          const periods=new Set();
          for(const item of remove)periods.add(String(item.period||String(item.date||'').slice(0,7).replace('-','')||''));
          task.occurrences=task.occurrences.filter(item=>!remove.has(item));
          for(const period of periods){
            if(!/^\d{6}$/.test(period))continue;
            if(canRecalculateTaskHistory(period)){delete task.history[period];continue;}
            const values=task.occurrences.filter(item=>String(item.period||String(item.date||'').slice(0,7).replace('-',''))===period&&item.result!=='skipped'&&item.result!=='scheduled').map(item=>projectValue(item.progress)).filter(value=>value!==null);
            if(values.length)task.history[period]=values.reduce((sum,value)=>sum+value,0)/values.length;else delete task.history[period];
          }
          task.progress=recurringTaskProgress(task);
          task.updatedAt=stamp();
          projectChanged=true;
        }
        if(projectChanged){project.updatedAt=stamp();changed=true;}
      }
      localStorage.setItem(key,'1');
      if(changed)saveLocal();
    }

    return { cleanupDuplicateScreenshotOccurrences };
  }

  return { createMaintenance };
});
