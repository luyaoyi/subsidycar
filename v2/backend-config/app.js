const mockActivities = [
  {id:'SC202608001',name:'暑期用车智能补贴',channel:'同程旅行APP',subBusiness:'接机',type:'代金券',inventory:500000,remain:328600,status:'published',updated:'2026-08-08 18:32:10',operator:'卢堯燚',begin:'2026-08-01T00:00',end:'2026-09-01T00:00'},
  {id:'SC202607016',name:'机场接送优惠补贴',channel:'同程旅行小程序',subBusiness:'送机',type:'代金券',inventory:200000,remain:86120,status:'published',updated:'2026-08-07 15:20:44',operator:'王丽',begin:'2026-07-20T00:00',end:'2026-09-20T00:00'},
  {id:'SC202608009',name:'用车补贴灰度验证',channel:'同程旅行APP',subBusiness:'接站',type:'代金券',inventory:80000,remain:80000,status:'draft',updated:'2026-08-09 11:08:23',operator:'卢堯燚',begin:'2026-08-15T00:00',end:'2026-08-31T23:59'},
  {id:'SC202606088',name:'端午用车补贴',channel:'同程旅行APP',subBusiness:'送站',type:'代金券',inventory:100000,remain:0,status:'offline',updated:'2026-06-12 09:25:16',operator:'赵敏',begin:'2026-05-25T00:00',end:'2026-06-12T00:00'}
];

const promotionOptions = ['用车通用券发放活动（LQ20260801）','打车暑期券发放活动（LQ20260806）','接送机新客券活动（LQ20260711）'];
const mockEmployees = [
  {code:'100086',name:'卢堯燚',department:'营销运营中心'},
  {code:'102315',name:'王丽',department:'用车事业部'},
  {code:'106728',name:'赵敏',department:'营销产品部'},
  {code:'108642',name:'陈晨',department:'用户增长中心'},
  {code:'112093',name:'李航',department:'用车技术中心'},
  {code:'115836',name:'周雨',department:'营销活动运营'}
];
const orderScenes = {regular:'常规下单', fusion:'网顺融合', append:'追加场景'};
const versionSelect=document.getElementById('backendVersion');
const requestedVersion=new URLSearchParams(window.location.search).get('version');
if(requestedVersion && [...versionSelect.options].some(option=>option.value===requestedVersion)){
  versionSelect.value=requestedVersion;
}
let backendVersion=versionSelect.value;
function visibleScenes(){
  return Object.entries(orderScenes).filter(([value])=>value!=='append'||backendVersion==='append');
}
const mockSubsidyData = [
  ['2026-11-30 19:55:40','regular','接站',77,'已作废'],
  ['2026-11-30 19:55:32','fusion','接站',30,'已作废'],
  ['2026-11-30 09:44:08','fusion','接机',67,'已使用'],
  ['2026-11-27 10:13:42','regular','送机',50,'已作废'],
  ['2026-11-26 18:47:17','fusion','送机',79,'已冻结'],
  ['2026-11-25 09:24:09','regular','送站',81,'已作废'],
  ['2026-11-24 19:50:12','regular','送站',62,'已作废'],
  ['2026-11-24 19:48:43','fusion','送站',25,'已作废'],
  ['2026-11-24 19:47:37','regular','送站',25,'已作废'],
  ['2026-11-24 13:46:36','regular','送机',75,'已作废']
].map(([issueTime,scene,subBusiness,couponAmount,couponStatus],index)=>{
  const sequence=String(index+1).padStart(3,'0');
  return {
    activityCode:scene==='fusion'?'SC202611002':'SC202611001',
    couponName:'100元用车动态券',
    mid:`120000${sequence}`,
    channel:index%3===2?'同程android(434)':'微信小程序(852)',
    scene,subBusiness,couponAmount,issueTime,couponStatus,
    couponNo:`CAR202611000000${sequence}`,
    orderNo:couponStatus==='已使用'?`YC202611000${sequence}`:'',
    tempOrderNo:`TMP202611000${sequence}`,
    uniqueId:`SS202611000000${sequence}`
  };
});
const deepClone = obj => JSON.parse(JSON.stringify(obj));
function defaultFusionRules(){
  const blankRule = () => ({gap:'', cap:''});
  return {
    ab:false,
    experiment:'',
    groups:['A组','B组','Z组'].map(name=>({name, enabled:true, ...blankRule()})),
    common:blankRule(),
    interval:''
  };
}
function defaultAppendRules(){
  const {ab,experiment,groups}=defaultFusionRules();
  return {ab,experiment,groups:groups.map(({name})=>({name,amount:''})),common:{amount:''}};
}
function normalizeAppendRules(settings){
  for(const rule of [settings.common,...settings.groups]){
    if(!Array.isArray(rule.tiers)) continue;
    const amounts=[...new Set(rule.tiers.map(tier=>tier.amount))];
    rule.amount=amounts.length===1?amounts[0]:'';
    delete rule.tiers;
  }
  return settings;
}
function selectedAppendRule(settings){
  return settings.ab?settings.groups[activeGroup]:settings.common;
}
const subsidyTypes={regular:'券前价补贴',fusion:'差额补贴',premium:'溢价补贴'};
const productCodes=['经济型_101','舒适型_102','商务型_103','六座商务_104','优享型_105'];
const cityOptions=['北京_1','上海_2','广州_3','深圳_4','杭州_5','苏州_6','南京_7','成都_8'];
function newProductRule(){
  return {products:[],ratio:'',cap:''};
}
function newPremiumTier(){
  return {start:'',end:'',rules:[newProductRule()]};
}
function defaultPremiumRules(){
  return {ab:false,experiment:'',groups:[],tiers:[newPremiumTier()]};
}
function premiumTiers(settings){
  return settings.ab?settings.groups[activeGroup].tiers:settings.tiers;
}
function normalizePremiumRules(settings){
  // Legacy records used either shared ranges with per-group amounts or one rule per range.
  function convertTier(tier,amount=tier){
    if(tier.rules) return tier;
    const rule={products:[...tier.products],ratio:amount?.ratio??'',cap:amount?.cap??''};
    return {start:tier.start,end:tier.end,rules:[rule]};
  }
  settings.groups.forEach((group,index)=>{
    if(group.tiers) group.tiers=group.tiers.map(tier=>convertTier(tier));
    else group.tiers=settings.tiers.map(tier=>convertTier(tier,tier.amounts?.[index]??{}));
  });
  settings.tiers=settings.tiers.map(tier=>convertTier(tier,tier.common??tier));
}
const allowedSubsidies={regular:['regular','premium'],fusion:['fusion','premium']};
function alignSubsidyWithScene(form){
  if(backendVersion!=='premium') return;
  const options=allowedSubsidies[form.scene];
  if(!options||options.includes(form.subsidyType)) return;
  form.subsidyType=options[0];
  toast(`${orderScenes[form.scene]}已选中${subsidyTypes[form.subsidyType]}`);
}
function paymentFor(subsidyType){
  return subsidyType==='premium'?'立减':'代金券';
}
function ruleScene(form){
  return backendVersion==='premium'?form.subsidyType:form.scene;
}
const currentSubBusinesses = ['接机','送机','接站','送站'];
const appendSubBusinesses = [...currentSubBusinesses,'顺风车','即时专车','预约专车'];
const activityChannels = ['微信小程序(852)', '同程android(434)', '同程IOS(433)', '鸿蒙APP(10212)'];
const legacySubBusinessMap = {打车:'接机',接送机:'送机',租车:'接站'};
let records = (JSON.parse(localStorage.getItem('smartSubsidyRecords') || 'null') || mockActivities)
  .map(({cashbackActivity, ab, experiment, groups, confirmInventoryLimited, inventoryLimited, ...item}) => ({...item,
    type:paymentFor(item.subsidyType),
    subBusiness:legacySubBusinessMap[item.subBusiness] || item.subBusiness,
    subBusinesses:item.subBusinesses || [legacySubBusinessMap[item.subBusiness] || item.subBusiness].filter(Boolean),
    channels:[...new Set((item.channels || [item.channel].filter(Boolean)).map(
      channel=>channel==='同程旅行小程序'?activityChannels[0]:channel
    ))]
  }));
let currentMode = 'add', currentId = '', activeGroup = 0;

const $ = s => document.querySelector(s);
const listView = $('#listView'), formView = $('#formView'), dataView = $('#dataView'), modalRoot = $('#modalRoot');

function toast(message, error=false){
  const el=$('#toast'); el.textContent=message; el.className=`toast ${error?'error':''} show`;
  clearTimeout(window.__toast); window.__toast=setTimeout(()=>el.className='toast',2200);
}
function fmtMoney(n){return Number(n).toLocaleString('zh-CN')}
function statusLabel(s){return s==='published'?'已发布':s==='offline'?'已下线':'草稿'}
function statusClass(s){return `status-${s}`}
function renderList(){
  listView.innerHTML=`
    <div class="breadcrumb">活动信息配置 <span>›</span> 用车智能补贴配置管理</div>
    <div class="panel">
      <div class="query-grid">
        <div class="field"><label>配置编号</label><input id="qCode" placeholder="请输入配置编号"></div>
        <div class="field"><label>配置名称</label><input id="qName" placeholder="请输入配置名称"></div>
        <div class="field"><label>配置状态</label><select id="qStatus"><option value="">全部</option><option value="draft">草稿</option><option value="published">已发布</option><option value="offline">已下线</option></select></div>
      </div>
      <div class="query-actions"><button class="btn primary-plain" data-act="query">⌕ 查询</button><button class="btn primary-plain" data-act="reset">↻ 重置</button><button class="btn primary-plain" data-act="new"><span class="plus">＋</span>新建</button><button class="btn primary-plain" data-act="refresh">↻ 刷新</button></div>
    </div>
    <div class="table-wrap"><table><thead><tr><th>序号</th><th>配置编号</th><th>配置名称</th><th>渠道</th><th>子业务</th><th>总库存（元）</th><th>剩余库存（元）</th><th>状态</th><th>更新人</th><th>更新时间</th><th>操作</th></tr></thead><tbody id="listBody"></tbody></table></div>
    <div class="pager">共 <span id="totalCount">${records.length}</span> 条 <button class="page-btn">‹</button><button class="page-btn active">1</button><button class="page-btn">›</button></div>`;
  bindListEvents(); applyFilter();
}
function setActiveNav(nav){
  document.querySelectorAll('[data-nav]').forEach(item=>item.classList.toggle('active',item.dataset.nav===nav));
}
const directMenu=$('[data-nav="direct"]');
directMenu.classList.toggle('hidden',backendVersion!=='premium');
const mockDirectRecords=Array.from({length:36},(_,index)=>{
  const id=String(1001+index);
  const time=new Date(Date.UTC(2026,11,1,10,35,0)-index*4*3600000);
  const status=['进行中','已完成','已取消','已完成'][index%4];
  const reserved=[1250,1800,900,2250,1600][index%5];
  const orderNo='YC2612'+id;
  const orders=[orderNo];
  if(index%3===0) orders.push('YC2612'+id+'01');
  let actual=null;
  if(status==='已完成') actual=reserved-(index%3)*100;
  if(status==='已取消') actual=0;
  return {
    activityCode:['SC202612001','SC202612002','SC202612003'][index%3],
    mid:String(23862001+index%11),orderNo,orders,
    time:time.toISOString().slice(0,19).replace('T',' '),status,reserved,actual
  };
});
function directRecordRow(item,index){
  const money=cents=>cents===null?'—':(cents/100).toFixed(2);
  return `<tr><td>${index+1}</td><td>${item.activityCode}</td><td>${item.mid}</td>
    <td>${item.orderNo}</td><td>${item.orders.join('<br>')}</td><td>${item.time}</td>
    <td>${item.status}</td><td class="money">${money(item.reserved)}</td><td class="money">${money(item.actual)}</td></tr>`;
}
let dataRows = [];
function renderData(direct=false){
  const timeLabel=direct?'参与时间':'发券时间';
  const directHeaders=['序号','活动code','mid','参与订单号','订单列表','参与时间','订单状态','预扣立减金额（元）','实际立减金额（元）'];
  dataView.innerHTML=`
    <div class="breadcrumb">用车补贴 <span>›</span> ${direct?'动态补贴数据（立减）':'发券记录'}</div>
    <form id="dataFilters" class="data-filters">
      <div class="subsidy-data-query">
        <div class="field"><label for="dActivityCode">活动code</label><input id="dActivityCode" placeholder="请输入"></div>
        <div class="field"><label for="dMid">用户mid</label><input id="dMid" placeholder="请输入"></div>
        <div class="field"><label for="dOrderNo">订单号</label><input id="dOrderNo" placeholder="请输入"></div>
        <div class="field date-range-field"><label class="${direct?'':'required'}" for="dStartDate">${timeLabel}</label><div class="date-range">
          <input id="dStartDate" aria-label="${direct?'参与':'发券'}开始时间" type="datetime-local" step="1" value="${direct?'':'2026-11-24T11:05:46'}"><span>至</span>
          <input id="dEndDate" aria-label="${direct?'参与':'发券'}结束时间" type="datetime-local" step="1" value="${direct?'':'2026-12-01T11:05:46'}">
        </div></div>
        ${direct?'':`<div class="field"><label for="dScene">补贴场景</label><select id="dScene"><option value="">全部</option>${visibleScenes().map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></div>`}
      </div>
      <div class="query-actions"><button type="submit" class="btn primary-plain small">⌕ 查询</button><button type="button" id="dReset" class="btn primary-plain small">↻ 重置</button></div>
    </form>
    ${direct?'<div class="direct-note">模拟数据 · 订单号可匹配参与订单号及订单列表中的任一订单。</div>':`<div class="query-help">ⓘ 发券时间必填，最多查询 7 天数据</div>`}
    <div class="table-wrap"><table class="records-table ${direct?'direct-table':''}"><thead><tr>${direct?directHeaders.map(label=>`<th>${label}</th>`).join(''):`<th>序号</th><th>活动code</th><th>补贴券名称</th><th>用户mid</th><th>渠道</th><th>补贴场景</th><th>子业务类型</th><th>补贴券面额</th><th>发券时间</th><th>券号</th><th>订单号</th><th>临时单号</th><th>补贴券状态</th><th>唯一标识</th>`}</tr></thead><tbody id="dataBody"></tbody></table></div>
    <div class="pager data-pager">
      <span>共 <span id="dataTotalCount">0</span> 条</span>
      <select id="dPageSize" aria-label="每页条数"><option value="5">5条/页</option><option value="10" selected>10条/页</option><option value="20">20条/页</option><option value="50">50条/页</option></select>
      <div id="dPageButtons"></div>
      <label>前往 <input id="dPageIndex" type="number" min="1" step="1" aria-label="目标页码"> 页</label>
    </div>`;
  $('#dataFilters').onsubmit=e=>{e.preventDefault();applyDataFilter()};
  $('#dReset').onclick=()=>{$('#dataFilters').reset();applyDataFilter()};
  $('#dPageSize').onchange=()=>renderDataPage(1);
  $('#dPageButtons').onclick=e=>{
    const page=e.target.dataset.page;
    if(page) renderDataPage(Number(page));
  };
  $('#dPageIndex').onchange=e=>renderDataPage(Number(e.target.value));
  applyDataFilter();
}
function applyDataFilter(){
  const activityCode=$('#dActivityCode').value.trim();
  const mid=$('#dMid').value.trim();
  const orderNo=$('#dOrderNo').value.trim();
  const direct=directMenu.classList.contains('active');
  const scene=$('#dScene')?.value;
  const start=$('#dStartDate').value, end=$('#dEndDate').value;
  if(direct){
    if(start&&end&&start>end) return toast('参与开始时间不能晚于结束时间',true);
    const endInclusive=end.length===16?end+':00':end;
    dataRows=mockDirectRecords.filter(item=>{
      const time=item.time.replace(' ','T');
      return item.activityCode.includes(activityCode)&&item.mid.includes(mid)&&
        item.orders.some(order=>order.includes(orderNo))&&
        (!start||time>=start)&&(!end||time<=endInclusive);
    });
    return renderDataPage(1);
  }
  if(!start||!end) return toast('请选择发券时间',true);
  const startTime=new Date(start).getTime(), endTime=new Date(end).getTime();
  if(startTime>endTime) return toast('发券开始时间不能晚于结束时间',true);
  if(endTime-startTime>7*24*60*60*1000) return toast('发券时间最多查询 7 天',true);

  dataRows=mockSubsidyData.filter(item=>{
    const issueTime=new Date(item.issueTime.replace(' ','T')).getTime();
    return item.activityCode.includes(activityCode)&&item.mid.includes(mid)&&item.orderNo.includes(orderNo)&&
      (!scene||item.scene===scene)&&issueTime>=startTime&&issueTime<=endTime;
  });
  renderDataPage(1);
}
function renderDataPage(page){
  const size=Number($('#dPageSize').value);
  const pages=Math.max(1,Math.ceil(dataRows.length/size));
  const dataPage=Math.min(pages,Math.max(1,Math.trunc(page)||1));
  const offset=(dataPage-1)*size;
  const rows=dataRows.slice(offset,offset+size);
  const direct=directMenu.classList.contains('active');
  if(direct){
    $('#dataBody').innerHTML=rows.length?rows.map((item,index)=>directRecordRow(item,offset+index)).join(''):'<tr><td colspan="9" class="empty">暂无数据</td></tr>';
  }else{
    $('#dataBody').innerHTML=rows.length?rows.map((item,index)=>`<tr>
    <td>${offset+index+1}</td><td>${item.activityCode}</td><td>${item.couponName}</td><td>${item.mid}</td><td>${item.channel}</td>
    <td>${orderScenes[item.scene]||'—'}</td><td>${item.subBusiness}</td><td>${item.couponAmount}</td><td>${item.issueTime}</td>
    <td>${item.couponNo}</td><td>${item.orderNo||'—'}</td><td>${item.tempOrderNo}</td><td>${item.couponStatus||'—'}</td><td>${item.uniqueId}</td>
  </tr>`).join(''):`<tr><td colspan="14" class="empty">暂无数据</td></tr>`;
  }
  $('#dataTotalCount').textContent=dataRows.length;
  $('#dPageIndex').value=dataPage;
  $('#dPageIndex').max=pages;
  $('#dPageButtons').innerHTML=`
    <button type="button" class="page-btn" aria-label="上一页" data-page="${dataPage-1}" ${dataPage===1?'disabled':''}>‹</button>
    ${Array.from({length:pages},(_,index)=>index+1).map(number=>`<button type="button" class="page-btn ${number===dataPage?'active':''}" data-page="${number}" ${number===dataPage?'aria-current="page"':''}>${number}</button>`).join('')}
    <button type="button" class="page-btn" aria-label="下一页" data-page="${dataPage+1}" ${dataPage===pages?'disabled':''}>›</button>`;
}
function applyFilter(){
  const code=$('#qCode')?.value.trim()||'', name=$('#qName')?.value.trim()||'', status=$('#qStatus')?.value||'';
  const rows=records.filter(x=>(!x.premiumVersion||backendVersion==='premium')&&(backendVersion==='append'||x.scene!=='append')&&(!code||x.id.includes(code))&&(!name||x.name.includes(name))&&(!status||x.status===status));
  $('#listBody').innerHTML=rows.length?rows.map((x,i)=>`<tr><td>${i+1}</td><td>${x.id}</td><td>${x.name}</td><td>${(x.channels||[x.channel]).join('、')}</td><td>${(x.subBusinesses||[x.subBusiness]).join('、')}</td><td>${fmtMoney(x.inventory)}</td><td>${fmtMoney(x.remain)}</td><td><span class="${statusClass(x.status)}"><i class="status-dot"></i>${statusLabel(x.status)}</span></td><td>${x.operator}</td><td>${x.updated}</td><td class="ops">${x.status==='draft'?`<button class="link" data-op="publish" data-id="${x.id}">发布</button>`:''}${x.status==='published'?`<button class="link danger" data-op="offline" data-id="${x.id}">下线</button>`:`<button class="link" data-op="edit" data-id="${x.id}">编辑</button>`}<button class="link" data-op="view" data-id="${x.id}">查看</button><button class="link" data-op="stock" data-id="${x.id}">补充库存</button><button class="link" data-op="log" data-id="${x.id}">日志</button></td></tr>`).join(''):`<tr><td colspan="11" class="empty">暂无数据</td></tr>`;
  $('#totalCount').textContent=rows.length;
}
function bindListEvents(){
  listView.onclick=e=>{
    const act=e.target.dataset.act, op=e.target.dataset.op, id=e.target.dataset.id;
    if(act==='query') applyFilter();
    if(act==='reset'){['qCode','qName','qStatus'].forEach(x=>$('#'+x).value='');applyFilter()}
    if(act==='new') openForm('add');
    if(act==='refresh'){renderList();toast('列表已刷新')}
    if(op==='edit') openForm('edit',id);
    if(op==='view') openForm('view',id);
    if(op==='publish'||op==='offline'){const r=records.find(x=>x.id===id);r.status=op==='publish'?'published':'offline';saveRecords();applyFilter();toast(op==='publish'?'发布成功':'已下线')}
    if(op==='stock') openStock(id);
    if(op==='log') openLog(id);
  }
}
function defaultForm(){return {id:'',name:'',scene:'regular',subsidyType:'regular',premium:defaultPremiumRules(),cityLimited:false,cityRelation:'and',departureCity:'',arrivalCity:'',regular:{ab:false,experiment:'',groups:[]},fusion:defaultFusionRules(),append:defaultAppendRules(),begin:'2026-08-15T00:00',end:'2026-09-30T23:59',channels:[],subBusinesses:['接机'],priority:50,inventory:100000,confirmInventory:100000,userLimit:1,dailyLimited:true,dayLimit:1,type:'代金券',discountLabel:'',couponActivity:promotionOptions[0],notifyUsers:[deepClone(mockEmployees[0])],oldDiscountLeft:0,oldDiscountRight:1,oldPrices:[{left:0,right:50,cap:8,confirmCap:8}]};}
function recordToForm(r){const f=defaultForm();Object.assign(f,deepClone(r));normalizePremiumRules(f.premium);f.append=normalizeAppendRules(f.append);f.channels=r.channels||[r.channel].filter(Boolean);f.subBusinesses=r.subBusinesses||[legacySubBusinessMap[r.subBusiness]||r.subBusiness].filter(Boolean);return f}
function openForm(mode,id=''){
  currentMode=mode;currentId=id;activeGroup=0;
  window.formData=mode==='add'?defaultForm():recordToForm(records.find(x=>x.id===id));
  if(mode==='edit') alignSubsidyWithScene(window.formData);
  listView.classList.add('hidden');dataView.classList.add('hidden');formView.classList.remove('hidden');renderForm();window.scrollTo(0,0);
}
function renderForm(){
  const f=window.formData, ro=currentMode==='view'?'disabled':'', modeText=currentMode==='add'?'新建':currentMode==='edit'?'编辑':'查看';
  const isPremium=backendVersion==='premium';
  const scene=ruleScene(f);
  const payment=paymentFor(scene);
  const selectedConditions=f.conditions??['提前预订时间'];
  const legacyChannels=f.channels.filter(channel=>!activityChannels.includes(channel));
  formView.innerHTML=`<div class="form-shell">
    <div class="breadcrumb"><a data-back>活动信息配置</a><span>›</span><a data-back>用车智能补贴配置管理</a><span>›</span>${modeText}配置</div>
    <div class="card"><div class="card-title"><span>基础信息</span>${currentMode==='view'?'<em class="readonly-note">查看模式不可编辑</em>':''}</div><div class="form-card-body"><div class="form-grid">
      <div class="form-row"><label for="activityCode">活动 code:</label><div class="input-wrap field-medium"><input id="activityCode" value="${f.id}" placeholder="保存后生成" disabled></div></div>
      <div class="form-row"><label class="required" for="activityName">活动名称:</label><div class="input-wrap field-medium"><input id="activityName" data-bind="name" value="${f.name}" ${ro} placeholder="请输入活动名称"></div></div>
      <div class="form-row"><label class="required" for="activityBegin">有效期:</label><div class="input-wrap activity-dates"><div class="date-range">
        <input id="activityBegin" aria-label="开始时间" data-bind="begin" type="datetime-local" value="${f.begin}" ${ro}><span>至</span>
        <input aria-label="结束时间" data-bind="end" type="datetime-local" value="${f.end}" ${ro}>
      </div></div></div>
      <div class="form-row"><label>业务类型:</label><div class="input-wrap"><label class="radio"><input type="radio" checked disabled>用车</label></div></div>
      <div class="form-row"><label class="required">业务子类型:</label><div class="input-wrap">${renderCheckboxGroup('subBusinesses',backendVersion==='current'?currentSubBusinesses:appendSubBusinesses,f.subBusinesses,ro)}</div></div>
      <div class="form-row"><label class="required">活动渠道:</label><div class="input-wrap">${renderCheckboxGroup('channels',activityChannels,f.channels,ro)}${legacyChannels.length?`<div class="tip" data-legacy-channels>原活动渠道：${legacyChannels.join('、')}${ro?'':'。请在上方重新选择。'}</div>`:''}</div></div>
      <div class="form-row"><label for="activityPriority">优先级:</label><div class="input-wrap"><div class="compact-number"><input id="activityPriority" data-bind="priority" type="number" value="${f.priority}" ${ro}><span class="tip">数值越大越优先</span></div></div></div>
    </div></div></div>
    <div class="card"><div class="card-title">库存与参与次数</div><div class="form-card-body"><div class="participation-config">
      <div class="form-row"><label id="participationLimitLabel">参与次数限制:</label><div class="input-wrap"><div class="check-group" role="group" aria-labelledby="participationLimitLabel">
        <label class="check"><input type="checkbox" data-limit="dailyLimited" ${f.dailyLimited?'checked':''} ${ro}>每人每日参与次数</label>
      </div></div></div>
      ${f.dailyLimited?`<div class="form-row"><label class="required">每人每日参与次数:</label><div class="input-wrap"><div class="number-stepper"><button type="button" data-day-step="-1" ${ro}>−</button><input data-bind="dayLimit" type="number" min="1" value="${f.dayLimit}" ${ro}><button type="button" data-day-step="1" ${ro}>＋</button></div></div></div>`:''}
      <div class="form-row"><label class="required">总库存:</label><div class="input-wrap"><div class="number-stepper stock-stepper"><button type="button" data-stock-step="inventory:-1" ${ro}>−</button><input data-bind="inventory" type="number" min="0" required value="${f.inventory}" ${ro}><button type="button" data-stock-step="inventory:1" ${ro}>＋</button></div><span class="inline-tip">元</span></div></div>
      <div class="form-row"><label class="required">确认总库存:</label><div class="input-wrap"><div class="number-stepper stock-stepper"><button type="button" data-stock-step="confirmInventory:-1" ${ro}>−</button><input data-bind="confirmInventory" type="number" min="0" required value="${f.confirmInventory}" ${ro}><button type="button" data-stock-step="confirmInventory:1" ${ro}>＋</button></div><span class="inline-tip">元</span></div></div>
    </div></div></div>
    <div class="card"><div class="card-title">策略配置</div><div class="form-card-body">
      <div class="form-grid"><div class="form-row"><label>策略类型:</label><div class="input-wrap"><div class="radio-group"><label class="radio"><input type="radio" checked disabled>人工策略</label><label class="radio"><input type="radio" disabled>算法策略</label></div></div></div>
      <div class="form-row"><label id="orderSceneLabel" class="required">补贴场景:</label><div class="input-wrap"><div class="radio-group" role="radiogroup" aria-labelledby="orderSceneLabel">
        ${visibleScenes().map(([value,label])=>`<label class="radio"><input type="radio" name="orderScene" value="${value}" ${f.scene===value?'checked':''} ${ro}>${label}</label>`).join('')}
      </div></div></div>
      ${isPremium?renderSubsidyTypes(f,ro):''}
      <div class="form-row full"><label>条件限制:</label><div class="input-wrap"><div class="check-group">${renderCheckboxGroup('conditions',['接送新老用户','用车时段','提前预订时间','先知人群'],selectedConditions,ro)}
        ${isPremium?`<label class="check"><input type="checkbox" data-limit="cityLimited" ${f.cityLimited?'checked':''} ${ro}>起抵城市限制</label>`:''}</div></div></div></div>
      ${isPremium&&f.cityLimited?renderCityLimits(f,ro):''}
      <div class="card subsidy-rules"><div class="card-title">智能补贴规则</div><div class="form-card-body">${renderSceneRules(f,scene,ro)}</div></div>
      <div class="form-grid">
        ${isPremium?renderPaymentMethod(payment):'<div class="form-row"><label>补贴类型:</label><div class="input-wrap"><label class="radio"><input type="radio" checked disabled>代金券</label></div></div>'}
        ${payment==='立减'?`<div class="form-row">
          <label for="discountLabel">立减标签:</label>
          <div class="input-wrap field-medium"><input id="discountLabel" data-bind="discountLabel" type="text" placeholder="请输入立减标签" ${ro}></div>
        </div>`:`<div class="form-row"><label class="required" for="couponActivity">发券活动:</label><div class="input-wrap field-medium"><select id="couponActivity" data-bind="couponActivity" ${ro}>${promotionOptions.map(x=>`<option ${f.couponActivity===x?'selected':''}>${x}</option>`).join('')}</select></div></div>`}
      </div>
    </div></div>
    <div class="card"><div class="card-title">预警配置</div><div class="form-card-body"><div class="form-grid">
      <div class="form-row"><label for="warningThreshold">补贴预警值:</label><div class="input-wrap"><div class="compact-number"><input id="warningThreshold" type="number" data-bind="warningThreshold" value="${f.warningThreshold??10000}" ${ro}><span>元</span></div></div></div>
      <div class="form-row"><label class="required" for="notifySearch">通知人:</label><div class="input-wrap field-wide">${renderNotifySelector(f,ro)}</div></div>
    </div></div></div>
    <div class="footer-actions"><button class="btn" data-back>返回</button>${currentMode!=='view'?'<button class="btn primary" data-save>确认保存</button>':''}</div>
  </div>`;
  const discountLabel=formView.querySelector('#discountLabel');
  if(discountLabel) discountLabel.value=f.discountLabel;
  bindFormEvents();
}
function renderSubsidyTypes(f,ro){
  return `<div class="form-row full"><label class="required">补贴类型:</label><div class="input-wrap"><div class="radio-group">
    ${Object.entries(subsidyTypes).map(([key,label])=>{
      const restricted=!allowedSubsidies[f.scene]?.includes(key);
      return `<label class="radio ${restricted?'restricted-type':''}">
        <input name="subsidyType" type="radio" value="${key}" ${f.subsidyType===key?'checked':''} ${restricted?'disabled':ro}>${label}
      </label>`;
    }).join('')}
    <span class="tip">${f.scene==='fusion'?'网顺融合支持差额补贴和溢价补贴':'常规下单支持券前价补贴和溢价补贴'}</span>
  </div></div></div>`;
}
function renderPaymentMethod(payment){
  return `<div class="form-row full"><label class="required">补贴方式:</label><div class="input-wrap">
    <label class="radio"><input name="paymentMethod" type="radio" value="${payment}" checked disabled>${payment}</label>
  </div></div>`;
}
function renderCityLimits(f,ro){
  function citySelect(key,label){
    return `<div class="form-row"><label for="${key}">${label}:</label><div class="input-wrap"><select id="${key}" data-bind="${key}" ${ro}>
      <option value="">请选择城市</option>${cityOptions.map(city=>`<option ${f[key]===city?'selected':''}>${city}</option>`).join('')}
    </select></div></div>`;
  }
  return `<div class="form-grid city-limits">
    <div class="form-row full"><label class="required">起抵城市关系:</label><div class="input-wrap"><div class="radio-group">
      <label class="radio"><input type="radio" name="cityRelation" value="and" ${f.cityRelation==='and'?'checked':''} ${ro}>且</label>
      <label class="radio"><input type="radio" name="cityRelation" value="or" ${f.cityRelation==='or'?'checked':''} ${ro}>或</label>
      <span class="tip">出发城市和到达城市至少选择一项</span>
    </div></div></div>
    ${citySelect('departureCity','出发城市')}${citySelect('arrivalCity','到达城市')}
  </div>`;
}
function renderSceneRules(f,scene,ro){
  if(scene==='premium') return renderPremiumRules(f.premium,ro);
  if(scene==='fusion') return renderFusionRules(f.fusion,ro);
  if(scene==='append') return renderAppendRules(f.append,ro);
  return renderOldRules(f,ro);
}
function renderPremiumRules(settings,ro){
  const controls=renderExperimentControls(settings,ro,'premium');
  if(settings.ab&&!settings.experiment) return controls;
  const tiers=premiumTiers(settings);
  const previous=settings.ab&&activeGroup>0?settings.groups[activeGroup-1]:null;
  return `${controls}
    <div class="premium-tiers" ${settings.ab?'data-experiment-results':''}>
      <div class="tier-heading"><h4>公里段补贴</h4>
        ${ro?'':`<div class="tier-actions">
          ${previous?`<button type="button" class="btn primary-plain small" data-copy-previous>复制上一组（${previous.name}）</button>`:''}
          <button type="button" class="btn primary small" data-add-tier>＋ 添加公里段</button>
        </div>`}
      </div>
      <p class="tip">公里段包含起点，不含终点。${ro?'':'点击「添加组合」可为同一公里段的不同车型设置独立的比例和上限。'}</p>
      <table class="premium-table"><thead><tr><th>公里段（公里）</th><th class="required">产品 code（车型）</th><th class="required">溢价立减比例（%）</th><th class="required">溢价立减上限（元）</th>${ro?'':'<th>操作</th>'}</tr></thead>
      <tbody>${tiers.map((tier,index)=>renderPremiumTier(tier,index,tiers.length,ro)).join('')}</tbody></table>
    </div>`;
}
function renderPremiumTier(tier,index,count,ro){
  const label=`第 ${index+1} 个公里段`;
  function numberInput(field,title,value,limits,row=''){
    const prefix=row===''?label:`${label}第 ${row+1} 个组合`;
    return `<input aria-label="${prefix}${title}" data-tier="${index}" data-tier-field="${field}" data-rule-index="${row}" type="number" required ${limits} value="${value}" ${ro}>`;
  }
  const range=`<td rowspan="${tier.rules.length}">
    <div class="km-range">${numberInput('start','起始公里',tier.start,'min="0" step="any"')}<span>至</span>${numberInput('end','结束公里',tier.end,'min="0" step="any"')}</div>
    ${ro?'':`<div class="range-actions">
      <button type="button" class="link" data-add-combination="${index}">＋ 添加组合</button>
      ${count>1?`<button type="button" class="link danger" data-remove-tier="${index}">删除公里段</button>`:''}
    </div>`}
  </td>`;
  return tier.rules.map((rule,row)=>`<tr>
    ${row===0?range:''}
    <td><details class="product-select">
      <summary>${rule.products.join('、')||'请选择车型'}</summary>
      <div class="product-options">${productCodes.map(code=>`<label class="check"><input type="checkbox" data-product-tier="${index}" data-rule-index="${row}" value="${code}" ${rule.products.includes(code)?'checked':''} ${ro}>${code}</label>`).join('')}</div>
    </details></td>
    <td>${numberInput('ratio','溢价立减比例',rule.ratio,'min="0" max="300" step="1" inputmode="numeric" placeholder="0～300"',row)}</td>
    <td>${numberInput('cap','溢价立减上限',rule.cap,'min="1" max="999" step="1" inputmode="numeric" placeholder="1～999"',row)}</td>
    ${ro?'':`<td><button type="button" class="link danger" data-remove-combination="${index}" data-rule-index="${row}" ${tier.rules.length===1?'disabled':''}>删除</button></td>`}
  </tr>`).join('');
}
function renderOldRules(f,ro){return `<div class="form-grid"><div class="form-row full"><label class="required">已享受优惠比例:</label><div class="input-wrap"><div class="two-inputs discount-range"><input aria-label="优惠比例下限" data-bind="oldDiscountLeft" type="number" value="${f.oldDiscountLeft}" ${ro}><span>～</span><input aria-label="优惠比例上限" data-bind="oldDiscountRight" type="number" value="${f.oldDiscountRight}" ${ro}></div><div class="tip">已享受优惠比例 = 优惠金额 / 总票价，满足区间才享受补贴，左闭右开</div></div></div></div>${renderExperimentControls(f.regular,ro,'regular')}<h4>价格区间</h4><table class="old-rule-table"><thead><tr><th>序号</th><th>最小券前价（包含）</th><th>最大券前价（不包含）</th><th>优惠金额上限</th><th>确认优惠金额上限</th></tr></thead><tbody>${f.oldPrices.map((x,i)=>`<tr><td>${i+1}</td><td><input data-old="${i}.left" type="number" value="${x.left}" ${ro}></td><td><input data-old="${i}.right" type="number" value="${x.right}" ${ro}></td><td><input data-old="${i}.cap" type="number" value="${x.cap}" ${ro}></td><td><input data-old="${i}.confirmCap" type="number" value="${x.confirmCap}" ${ro}></td></tr>`).join('')}</tbody></table>${currentMode!=='view'?'<button class="btn primary small" data-add-old><span class="plus">＋</span>添加价格区间</button>':''}`}
function renderExperimentControls(settings,ro,scene='fusion'){
  const group=settings.groups[activeGroup];
  const tabs=settings.groups.map(({name},index)=>{
    if(scene==='regular') return `<span class="tab">${name}</span>`;
    return `<button type="button" class="tab ${index===activeGroup?'active':''}" data-group="${index}" aria-pressed="${index===activeGroup}">${name}${name==='Z组'?'（兜底）':''}</button>`;
  }).join('');
  return `<div class="form-grid"><div class="form-row full"><label>是否接入AB实验:</label><div class="input-wrap"><div class="radio-group">
    <label class="radio"><input name="ab" type="radio" value="1" ${settings.ab?'checked':''} ${ro}>是</label>
    <label class="radio"><input name="ab" type="radio" value="0" ${!settings.ab?'checked':''} ${ro}>否</label>
  </div></div></div></div>
  ${settings.ab?`<div class="experiment-bar">
    <label for="ruleExperiment">AB实验</label><input id="ruleExperiment" type="text" data-rule-experiment placeholder="请输入 AB 实验标识" ${ro}>
    ${ro?'':'<button type="button" class="btn primary-plain" data-fetch-groups>获取分组</button>'}
  </div>
  ${settings.experiment?`<div data-experiment-results><div class="tabs">${tabs}</div>
    ${scene==='fusion'?`<div class="form-row"><label>当前组是否补贴:</label><div class="input-wrap"><div class="radio-group">
      <label class="radio"><input name="groupEnabled" type="radio" value="1" ${group.enabled?'checked':''} ${ro}>是</label>
      <label class="radio"><input name="groupEnabled" type="radio" value="0" ${!group.enabled?'checked':''} ${ro}>否</label>
    </div></div></div>`:''}
  </div>`:''}`:''}`;
}
function renderFusionRules(fusion,ro){
  const rule=fusion.ab?fusion.groups[activeGroup]:fusion.common;
  return `
    <div class="info-tip">网顺融合补贴场景下，下单时若接送价 − 网约车价 &gt; 网约车接送合理价差，则按实际价差补贴，最高补贴至补贴上限。</div>
    <div class="form-grid fusion-interval"><div class="form-row">
      <label class="required" for="fusionInterval">补贴间隔:</label>
      <div class="input-wrap"><div class="fusion-number"><input id="fusionInterval" data-fusion-interval type="number" min="0" max="9999" step="1" required value="${fusion.interval}" ${ro}><span>分钟</span></div><div class="tip">本次和下一次发券的间隔</div></div>
    </div></div>
    ${renderExperimentControls(fusion,ro)}
    ${fusion.ab&&!fusion.experiment?'':!fusion.ab||rule.enabled?`<div class="form-grid fusion-amounts" ${fusion.ab?'data-experiment-results':''}>
      <div class="form-row"><label class="required" for="fusionGap">网约车接送合理价差:</label><div class="input-wrap"><div class="fusion-number"><input id="fusionGap" data-fusion-rule="gap" type="number" inputmode="numeric" min="1" max="999" step="1" required value="${rule.gap}" ${ro}><span>元</span></div></div></div>
      <div class="form-row"><label class="required" for="fusionCap">补贴上限:</label><div class="input-wrap"><div class="fusion-number"><input id="fusionCap" data-fusion-rule="cap" type="number" inputmode="numeric" min="1" max="999" step="1" required value="${rule.cap}" ${ro}><span>元</span></div></div></div>
    </div>`:'<div class="empty" data-experiment-results>当前分组配置为不补贴</div>'}`;
}
function renderAppendRules(settings,ro){
  const rule=selectedAppendRule(settings);
  return `
    ${renderExperimentControls(settings,ro,'append')}
    ${settings.ab&&!settings.experiment?'':`<div class="form-grid fusion-amounts" ${settings.ab?'data-experiment-results':''}><div class="form-row">
      <label class="required" for="appendAmount">补贴金额:</label>
      <div class="input-wrap"><div class="fusion-number">
        <input id="appendAmount" data-append-amount type="number" inputmode="numeric" min="1" max="999" step="1" required value="${rule.amount}" ${ro}><span>元</span>
      </div></div>
    </div></div>`}`;
}
function renderNotifySelector(f,ro){return `<div class="notify-selector"><div class="notify-control">${f.notifyUsers.map(user=>`<span class="person-tag">${user.name}（${user.code}）${currentMode!=='view'?`<button type="button" data-remove-notify="${user.code}">×</button>`:''}</span>`).join('')}<input id="notifySearch" placeholder="输入姓名或工号搜索" autocomplete="off" ${ro}></div><div id="notifySuggestions" class="notify-suggestions hidden"></div><div class="tip">支持输入姓名或工号，可选择多人</div></div>`}
function renderCheckboxGroup(field,options,values,ro){
  return `<div class="check-group">${options.map(value=>`<label class="check"><input type="checkbox" data-multi-field="${field}" value="${value}" ${values.includes(value)?'checked':''} ${ro}>${value}</label>`).join('')}</div>`;
}
function updateNotifySuggestions(keyword){
  const box=$('#notifySuggestions');if(!box)return;
  const selected=new Set(window.formData.notifyUsers.map(user=>user.code));
  const matches=mockEmployees.filter(user=>!selected.has(user.code)&&(!keyword||user.name.includes(keyword)||user.code.includes(keyword))).slice(0,5);
  box.innerHTML=matches.map(user=>`<button type="button" data-add-notify="${user.code}"><strong>${user.name}</strong><span>${user.code} · ${user.department}</span></button>`).join('');
  box.classList.toggle('hidden',matches.length===0);
}
function bindFormEvents(){
  formView.querySelectorAll('.product-select').forEach(menu=>{
    menu.ontoggle=()=>{
      if(menu.open) formView.querySelectorAll('.product-select[open]').forEach(other=>{
        if(other!==menu) other.open=false;
      });
    };
  });
  formView.onclick=e=>{
    if(!e.target.closest('.product-select')){
      formView.querySelectorAll('.product-select[open]').forEach(menu=>menu.open=false);
    }
    if(e.target.closest('[data-back]')) return showList();
    if(e.target.dataset.fetchGroups!==undefined){
      syncInputs();
      const scene=ruleScene(window.formData);
      const settings=window.formData[scene];
      if(!settings.experimentInput) return toast('请输入 AB 实验标识',true);
      if(settings.experiment!==settings.experimentInput){
        settings.groups=scene==='append'?defaultAppendRules().groups:defaultFusionRules().groups;
        if(scene==='premium'){
          settings.groups=settings.groups.map(({name})=>({
            name,
            tiers:settings.tiers.map(({start,end,rules})=>({
              start,end,rules:rules.map(({products})=>({...newProductRule(),products:[...products]}))
            }))
          }));
        }
        settings.experiment=settings.experimentInput;
      }
      activeGroup=0;
      renderForm();
      toast('已获取分组');
      return;
    }
    if(e.target.dataset.group!==undefined){syncInputs();activeGroup=+e.target.dataset.group;renderForm()}
    if(e.target.dataset.copyPrevious!==undefined){
      syncInputs();
      const settings=window.formData.premium;
      const previous=settings.groups[activeGroup-1];
      const current=settings.groups[activeGroup];
      current.tiers=deepClone(previous.tiers);
      renderForm();
      toast(`已复制${previous.name}的配置到${current.name}`);
      return;
    }
    const {addCombination,removeCombination,ruleIndex}=e.target.dataset;
    if(addCombination!==undefined||removeCombination!==undefined){
      syncInputs();
      const tier=premiumTiers(window.formData.premium)[addCombination??removeCombination];
      if(addCombination!==undefined) tier.rules.push(newProductRule());
      else if(tier.rules.length>1) tier.rules.splice(Number(ruleIndex),1);
      renderForm();
      return;
    }
    if(e.target.dataset.addTier!==undefined||e.target.dataset.removeTier!==undefined){
      syncInputs();
      const tiers=premiumTiers(window.formData.premium);
      if(e.target.dataset.addTier!==undefined){
        tiers.push(newPremiumTier());
      }else if(tiers.length>1){
        tiers.splice(Number(e.target.dataset.removeTier),1);
      }
      renderForm();
      return;
    }
    if(e.target.dataset.addOld!==undefined){syncInputs();window.formData.oldPrices.push({left:0,right:100,cap:10,confirmCap:10});renderForm()}
    if(e.target.dataset.dayStep!==undefined){syncInputs();window.formData.dayLimit=Math.max(1,(+window.formData.dayLimit||1)+(+e.target.dataset.dayStep));renderForm()}
    if(e.target.dataset.stockStep){syncInputs();const [field,step]=e.target.dataset.stockStep.split(':');window.formData[field]=Math.max(0,(+window.formData[field]||0)+(+step));renderForm()}
    const addNotifyTarget=e.target.closest('[data-add-notify]');if(addNotifyTarget){syncInputs();const user=mockEmployees.find(item=>item.code===addNotifyTarget.dataset.addNotify);if(user&&!window.formData.notifyUsers.some(item=>item.code===user.code))window.formData.notifyUsers.push(deepClone(user));renderForm()}
    const removeNotifyTarget=e.target.closest('[data-remove-notify]');if(removeNotifyTarget){syncInputs();window.formData.notifyUsers=window.formData.notifyUsers.filter(user=>user.code!==removeNotifyTarget.dataset.removeNotify);renderForm()}
    if(e.target.dataset.save!==undefined) saveForm();
  };
  formView.onchange=e=>{
    if(e.target.name==='subsidyType'){
      syncInputs();
      window.formData.subsidyType=e.target.value;
      activeGroup=0;
      renderForm();
      return;
    }
    if(e.target.name==='cityRelation') window.formData.cityRelation=e.target.value;
    if(e.target.dataset.productTier!==undefined){
      const menu=e.target.closest('details');
      const tier=premiumTiers(window.formData.premium)[e.target.dataset.productTier];
      const rule=tier.rules[e.target.dataset.ruleIndex];
      rule.products=[...menu.querySelectorAll('input:checked')].map(input=>input.value);
      menu.querySelector('summary').textContent=rule.products.join('、')||'请选择车型';
    }
    if(e.target.name==='orderScene'){
      syncInputs();
      window.formData.scene=e.target.value;
      alignSubsidyWithScene(window.formData);
      activeGroup=0;
      renderForm();
    }
    if(e.target.name==='ab'){syncInputs();window.formData[ruleScene(window.formData)].ab=e.target.value==='1';activeGroup=0;renderForm()}
    if(e.target.name==='groupEnabled'){syncInputs();window.formData.fusion.groups[activeGroup].enabled=e.target.value==='1';renderForm()}
    if(e.target.dataset.limit){
      syncInputs();
      window.formData[e.target.dataset.limit]=e.target.checked;
      renderForm();
      formView.querySelector(`[data-limit="${e.target.dataset.limit}"]`).focus({preventScroll:true});
    }
    if(e.target.dataset.multiField==='conditions'){
      window.formData.conditions=[...formView.querySelectorAll('[data-multi-field="conditions"]:checked')].map(input=>input.value);
    }
    if(e.target.dataset.multiField==='subBusinesses'){
      const {value,checked}=e.target;
      const selected=new Set(window.formData.subBusinesses);
      if(checked) selected.add(value);
      else selected.delete(value);
      window.formData.subBusinesses=[...selected];
    }
    if(e.target.dataset.multiField==='channels'){
      const field=e.target.dataset.multiField;
      window.formData[field]=[...formView.querySelectorAll(`[data-multi-field="${field}"]:checked`)].map(input=>input.value);
      if(formView.querySelector('[data-legacy-channels]')){
        formView.querySelector('[data-legacy-channels]').remove();
      }
    }
  };
  const experiment=formView.querySelector('[data-rule-experiment]');
  if(experiment){
    const settings=window.formData[ruleScene(window.formData)];
    experiment.value=settings.experimentInput??settings.experiment;
    const syncGroupVisibility=()=>{
      const waiting=experiment.value.trim()!==settings.experiment;
      formView.querySelectorAll('[data-experiment-results]').forEach(element=>{element.hidden=waiting});
    };
    experiment.oninput=syncGroupVisibility;
    syncGroupVisibility();
  }
  const notifySearch=$('#notifySearch');if(notifySearch&&!notifySearch.disabled){notifySearch.onfocus=()=>updateNotifySuggestions(notifySearch.value.trim());notifySearch.oninput=()=>updateNotifySuggestions(notifySearch.value.trim())}
}
function syncInputs(){
  const settings=window.formData[ruleScene(window.formData)];
  const experiment=formView.querySelector('[data-rule-experiment]');
  if(experiment) settings.experimentInput=experiment.value.trim();
  formView.querySelectorAll('[data-tier-field]').forEach(input=>{
    const tier=premiumTiers(settings)[input.dataset.tier];
    const field=input.dataset.tierField;
    const target=input.dataset.ruleIndex===''?tier:tier.rules[input.dataset.ruleIndex];
    target[field]=input.value===''?'':input.valueAsNumber;
  });
  const interval=formView.querySelector('[data-fusion-interval]');
  if(interval){
    settings.interval=interval.value===''?'':interval.valueAsNumber;
    const rule=settings.ab?settings.groups[activeGroup]:settings.common;
    formView.querySelectorAll('[data-fusion-rule]').forEach(el=>{
      rule[el.dataset.fusionRule]=el.value===''?'':el.valueAsNumber;
    });
  }
  const amount=formView.querySelector('[data-append-amount]');
  if(amount){
    selectedAppendRule(settings).amount=amount.value===''?'':amount.valueAsNumber;
  }
  formView.querySelectorAll('[data-bind]').forEach(el=>{
    const field=el.dataset.bind;
    const isStockField=field==='inventory'||field==='confirmInventory';
    window.formData[field]=el.type==='number'&&(!isStockField||el.value!=='')?+el.value:el.value;
  });
  formView.querySelectorAll('[data-old]').forEach(el=>{const [i,k]=el.dataset.old.split('.');window.formData.oldPrices[i][k]=+el.value});
}
function validateForm(f){
  if(!f.name.trim()) return '请填写配置名称';
  if(!f.begin||!f.end||f.begin>=f.end) return '活动结束时间必须晚于开始时间';
  if(!f.subBusinesses.length) return '请至少选择一个子业务';
  if(!f.channels.some(channel=>activityChannels.includes(channel))) return '请至少选择一个活动渠道';
  if(f.dailyLimited&&(+f.dayLimit<1||!Number.isInteger(+f.dayLimit))) return '每人每日参与次数必须为大于0的整数';
  if(!Number.isFinite(f.inventory)||f.inventory<0) return '请填写总库存，金额须大于或等于0';
  if(!Number.isFinite(f.confirmInventory)||f.confirmInventory<0) return '请填写确认总库存，金额须大于或等于0';
  if(!f.notifyUsers.length) return '请至少选择一名通知人';
  if(backendVersion==='premium'&&!allowedSubsidies[f.scene]?.includes(f.subsidyType)){
    return f.scene==='fusion'?'网顺融合请选择差额补贴或溢价补贴':'常规下单请选择券前价补贴或溢价补贴';
  }
  const settings=f[ruleScene(f)];
  if(settings.ab&&(!settings.experiment||(settings.experimentInput??settings.experiment)!==settings.experiment)){
    return '请输入 AB 实验标识并获取分组';
  }
  if(backendVersion==='premium'){
    if(f.cityLimited&&!f.departureCity&&!f.arrivalCity) return '请至少选择一个出发城市或到达城市';
    if(paymentFor(f.subsidyType)==='代金券'&&!f.couponActivity) return '请选择发券活动';
  }
  if(ruleScene(f)==='premium') return validatePremiumRules(f.premium);
  if(ruleScene(f)==='fusion') return validateFusionRules(f.fusion);
  if(f.scene==='append'){
    if(!f.couponActivity) return '请选择发券活动';
    const rules=f.append.ab?f.append.groups:[f.append.common];
    for(const rule of rules){
      if(!validSubsidyAmount(rule.amount)){
        return `${rule.name?rule.name+'：':''}补贴金额须为 1～999 的整数（元）`;
      }
    }
  }
  return '';
}
const validSubsidyAmount=value=>Number.isInteger(value)&&value>=1&&value<=999;
function validatePremiumRules(settings){
  const groups=settings.ab?settings.groups:[settings];
  for(const group of groups){
    const prefix=settings.ab?group.name+' · ':'';
    for(const [index,tier] of group.tiers.entries()){
      const label=prefix+`第 ${index+1} 个公里段`;
      if(!Number.isFinite(tier.start)||tier.start<0||!Number.isFinite(tier.end)||tier.end<=tier.start){
        return `${label}的终点须大于起点，起点至少为 0`;
      }
      const selected=new Set();
      for(const [row,rule] of tier.rules.entries()){
        const location=`${label}第 ${row+1} 个组合`;
        if(!rule.products.length) return `${location}请至少选择一个产品 code（车型）`;
        for(const code of rule.products){
          if(selected.has(code)) return `${location}的车型 ${code} 已在该公里段配置`;
          selected.add(code);
        }
        if(!Number.isInteger(rule.ratio)||rule.ratio<0||rule.ratio>300) return `${location}溢价立减比例须为 0～300 的整数（%）`;
        if(!validSubsidyAmount(rule.cap)) return `${location}溢价立减上限须为 1～999 的整数（元）`;
      }
      for(const previous of group.tiers.slice(0,index)){
        const overlaps=tier.start<previous.end&&tier.end>previous.start;
        if(overlaps&&previous.rules.some(rule=>rule.products.some(code=>selected.has(code)))){
          return `${label}与其他公里段存在相同车型的范围重叠`;
        }
      }
    }
  }
  return '';
}
function validateFusionRules(fusion){
  if(!Number.isInteger(fusion.interval)||fusion.interval<0||fusion.interval>9999){
    return '补贴间隔须为 0～9999 的整数（分钟）';
  }
  const rules=fusion.ab?fusion.groups.filter(group=>group.enabled):[fusion.common];
  for(const rule of rules){
    const prefix=rule.name?`${rule.name}：`:'';
    if(!validSubsidyAmount(rule.gap)) return `${prefix}网约车接送合理价差须为 1～999 的整数（元）`;
    if(!validSubsidyAmount(rule.cap)) return `${prefix}补贴上限须为 1～999 的整数（元）`;
  }
  return '';
}
function saveForm(){
  syncInputs();
  const f=window.formData;
  const error=validateForm(f);
  if(error) return toast(error,true);
  if(backendVersion==='premium'){
    f.premiumVersion=true;
    f.type=paymentFor(f.subsidyType);
    if(!f.cityLimited){
      f.departureCity='';
      f.arrivalCity='';
    }
    if(f.type==='立减') f.couponActivity='';
    else f.discountLabel='';
  }
  f.channel=f.channels.join('、');f.subBusiness=f.subBusinesses.join('、');const now='2026-08-10 '+new Date().toTimeString().slice(0,8);if(currentMode==='add'){f.id='SC'+Date.now().toString().slice(-9);records.unshift({...deepClone(f),remain:f.inventory,status:'draft',updated:now,operator:'卢堯燚'})}else{const idx=records.findIndex(x=>x.id===currentId);records[idx]={...records[idx],...deepClone(f),updated:now,operator:'卢堯燚'}}saveRecords();toast('保存成功');setTimeout(showList,500)}
function saveRecords(){localStorage.setItem('smartSubsidyRecords',JSON.stringify(records))}
function showList(){formView.classList.add('hidden');dataView.classList.add('hidden');listView.classList.remove('hidden');setActiveNav('config');renderList();window.scrollTo(0,0)}
function showData(direct=false){
  listView.classList.add('hidden');
  formView.classList.add('hidden');
  dataView.classList.remove('hidden');
  setActiveNav(direct?'direct':'data');
  renderData(direct);
  window.scrollTo(0,0);
}
function openStock(id){const r=records.find(x=>x.id===id);modalRoot.innerHTML=`<div class="modal-mask"><div class="modal"><div class="modal-header">补充库存 <button class="modal-close" data-close>×</button></div><div class="modal-body"><div class="form-row"><label>当前剩余库存:</label><div>${fmtMoney(r.remain)} 元</div></div><div class="form-row"><label class="required">补充金额:</label><div class="input-wrap"><input id="stockAmount" type="number" min="1" placeholder="请输入补充金额"></div></div><div class="form-row"><label>备注:</label><div class="input-wrap"><textarea placeholder="请输入补充原因"></textarea></div></div></div><div class="modal-footer"><button class="btn" data-close>取消</button><button class="btn primary" data-stock-confirm="${id}">确认</button></div></div></div>`;bindModal()}
function openLog(id){const r=records.find(x=>x.id===id);modalRoot.innerHTML=`<div class="modal-mask"><div class="modal"><div class="modal-header">操作日志 - ${id}<button class="modal-close" data-close>×</button></div><div class="modal-body"><div class="log-item"><div class="log-time">${r.updated}</div><div class="log-title">${r.operator} ${r.status==='draft'?'保存配置':'更新配置'}</div><div class="tip">${r.premiumVersion?'补贴方式':'补贴类型'}：${r.type}；当前状态：${statusLabel(r.status)}</div></div><div class="log-item"><div class="log-time">2026-08-01 10:16:08</div><div class="log-title">系统 创建配置</div><div class="tip">配置编号：${id}</div></div></div><div class="modal-footer"><button class="btn primary" data-close>关闭</button></div></div></div>`;bindModal()}
function bindModal(){modalRoot.onclick=e=>{if(e.target.dataset.close!==undefined)modalRoot.innerHTML='';if(e.target.dataset.stockConfirm){const n=+$('#stockAmount').value;if(!n||n<=0)return toast('请输入大于0的补充金额',true);const r=records.find(x=>x.id===e.target.dataset.stockConfirm);r.inventory+=n;r.remain+=n;saveRecords();modalRoot.innerHTML='';applyFilter();toast('库存补充成功')}}}
document.querySelectorAll('[data-nav]').forEach(item=>item.addEventListener('click',()=>{
  if(item.dataset.nav==='config') return showList();
  showData(item===directMenu);
}));
versionSelect.onchange=e=>{
  const editing=!formView.classList.contains('hidden');
  if(editing) syncInputs();
  backendVersion=e.target.value;
  directMenu.classList.toggle('hidden',backendVersion!=='premium');
  if(directMenu.classList.contains('active')) return showList();
  if(editing){
    activeGroup=0;
    const form=window.formData;
    const unavailable=form.scene==='append'&&backendVersion!=='append'||form.premiumVersion&&backendVersion!=='premium';
    if(unavailable) showList();
    else{
      if(currentMode!=='view') alignSubsidyWithScene(form);
      renderForm();
    }
  }else if(!dataView.classList.contains('hidden')){
    const scene=$('#dScene').value;
    $('#dScene').innerHTML='<option value="">全部</option>'+visibleScenes().map(([value,label])=>`<option value="${value}">${label}</option>`).join('');
    $('#dScene').value=scene==='append'&&backendVersion!=='append'?'':scene;
    applyDataFilter();
  }else{
    applyFilter();
  }
};
if(backendVersion==='premium'&&new URLSearchParams(window.location.search).get('page')==='direct'){
  showData(true);
}else{
  renderList();
}
