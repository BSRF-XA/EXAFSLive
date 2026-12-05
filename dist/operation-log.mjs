const stepNames={coordinates:['Applied coordinates to preview','应用坐标到结构预览'],
 import:['Imported spectrum','导入实验谱'],example:['Opened example','打开示例'],open:['Opened project','打开项目'],
 attach:['Attached FEFF paths','载入 FEFF 路径'],model:['FEFF calculation','FEFF 计算'],preprocess:['Spectrum preprocessing','实验谱预处理'],
 parameter:['Changed model parameter','调整模型参数'],settings:['Changed settings','修改设置'],inclusion:['Changed model groups','修改模型中的路径组'],
 fit:['R-space fit','R 空间拟合'],history:['Viewed saved fit','查看历史拟合'],export:['Prepared download','生成下载文件']
};
const states={queued:['Queued','已提交'],running:['Running','计算中'],succeeded:['Completed','已完成'],partial:['Partial result','已保存当前结果'],
 cancelled:['Stopped','已停止'],failed:['Failed','失败'],interrupted:['Interrupted','已中断'],stop_requested:['Stop requested','已请求停止'],unavailable:['Status unavailable','状态未能读取']};
const names={completed:'已完成',cancelled:'手动停止',interrupted:'已中断',atoms:'原子数',symmetry:'对称性',sharing:'共享关系',amplitude_mode:'振幅参数化方式',executionStarted:'计算开始时间',executionEnded:'计算结束时间',spectrum:'实验谱',modelId:'模型标识',runId:'任务标识',settings:'设置',paths:'路径',parameter:'参数',parameters:'参数值',value:'数值',unit:'单位',group:'路径组',scope:'作用范围',previous:'原值',file:'文件',durationSeconds:'经过时间（秒）',started:'提交时间',reason:'结束原因',points:'数据点数',index:'序号',structure:'结构',radius:'截断半径（Å）',absorber:'吸收位点',format:'格式',reused:'复用 FEFF 结果',mapping:'数据列',energyMin:'最低能量（eV）',energyMax:'最高能量（eV）',dataset:'数据集',enabled:'纳入模型',vary:'参与拟合',shared:'共享',minimum:'下界',maximum:'上界',stderr:'标准误差',element:'元素',edge:'吸收边',excluded:'排除区间',termination:'终止条件',de0:'ΔE₀',dr:'ΔR',sigma2:'σ²',coordination:'配位数 N',amplitude:'振幅乘数',fit_groups:'参与拟合的路径组',group_selection:'选组方式',algorithm:'算法',kweight:'k 权重',window:'窗函数',budget_seconds:'时间上限（秒）',max_evaluations:'全局搜索次数上限',seed:'随机种子',all:'全局',role:'参数',rfactor:'R 因子',at_bound:'触及边界',bound_side:'边界位置',s02_basis:'S₀² 来源',calibrated_s02:'固定 S₀²',differential_evolution:'差分进化',local:'局部最小二乘',budget_exhausted:'达到时间上限',converged:'已收敛',assumed:'假定值',manual:'手动选择',peak_in_interval:'按区间内参考峰选择',name:'名称',true:'是',false:'否'};
export function localTime(date){
 const pad=n=>String(n).padStart(2,'0'),off=-date.getTimezoneOffset();
 return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())+' '+[date.getHours(),date.getMinutes(),date.getSeconds()].map(pad).join(':')+' '+(off<0?'-':'+')+pad(Math.floor(Math.abs(off)/60))+':'+pad(Math.abs(off)%60);
}
export function operationText(e,zh){
 return [e.time,e.spectrum,stepNames[e.step]?.[+zh]??e.step,states[e.status]?.[+zh]??e.status].filter(Boolean).join(' · ');
}
export function detailsText(e,zh){
 const label=k=>zh?(names[k]??k):k.replaceAll('_',' ');
 function lines(obj,indent=''){
  return Object.entries(obj).filter(([,v])=>v!=null).flatMap(([k,v])=>{
   const prefix=indent+label(k)+'  ';
   if(typeof v==='object'&&!Array.isArray(v))return [prefix,...lines(v,indent+'  ')];
   if(Array.isArray(v)&&v.some(x=>typeof x==='object'))return [prefix,...v.flatMap((x,i)=>[indent+'  #'+(i+1),...lines(x,indent+'    ')])];
   const format=x=>typeof x==='number'?String(Number(x.toPrecision(7))):label(String(x));
   return [prefix+(Array.isArray(v)?v.map(format).join(', '):['file','structure','modelId','runId','dataset','spectrum'].includes(k)?v:format(v))];
  });
 }
 return lines({started:e.started,executionStarted:e.executionStarted,executionEnded:e.executionEnded,durationSeconds:e.durationSeconds,modelId:e.modelId,runId:e.runId,...e.details}).join('\n');
}
let dbPromise;
function database(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open('exafslive-workbench',1);req.onupgradeneeded=()=>req.result.createObjectStore('sessions');
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>{dbPromise=null;reject(req.error);};
 });return dbPromise;
}
export async function saveSession(key,value){
 const db=await database();return new Promise((resolve,reject)=>{
  const txn=db.transaction('sessions','readwrite');txn.objectStore('sessions').put(value,key);
  txn.oncomplete=()=>resolve();txn.onerror=txn.onabort=()=>reject(txn.error);
 });
}
export async function readSession(key){
 const db=await database();return new Promise((resolve,reject)=>{
  const req=db.transaction('sessions').objectStore('sessions').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
