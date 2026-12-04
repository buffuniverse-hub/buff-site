(function(){
var C=window.BUFF_CONFIG, BUCKET='site-media';
var $=function(s,r){return(r||document).querySelector(s)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};

/* ---------- 인증 (Supabase Auth REST) ---------- */
var S=null; try{S=JSON.parse(localStorage.getItem('buff_admin')||'null')}catch(e){}
function saveSession(j){S={access:j.access_token,refresh:j.refresh_token,exp:Date.now()+(j.expires_in-60)*1000,email:(j.user&&j.user.email)||(S&&S.email)};localStorage.setItem('buff_admin',JSON.stringify(S))}
function auth(path,body){return fetch(C.url+'/auth/v1/'+path,{method:'POST',headers:{apikey:C.key,'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.msg||j.error_description||j.message||'로그인 실패');return j})})}
function token(){
  if(!S)return Promise.reject(new Error('로그인이 필요합니다.'));
  if(Date.now()<S.exp)return Promise.resolve(S.access);
  return auth('token?grant_type=refresh_token',{refresh_token:S.refresh}).then(function(j){saveSession(j);return S.access}).catch(function(){logout();throw new Error('로그인이 만료되었습니다.')});
}
function logout(){
  S=null;localStorage.removeItem('buff_admin');
  if(window.clearContractDraft)window.clearContractDraft();
  if(cur==='contract')$('#main').replaceChildren();
  show(false);
}

/* ---------- API ---------- */
function api(method,path,body,extra){
  return token().then(function(t){
    var h=Object.assign({apikey:C.key,Authorization:'Bearer '+t},extra||{});
    if(body!==undefined&&!(body instanceof Blob))h['Content-Type']='application/json';
    return fetch(C.url+path,{method:method,headers:h,body:body===undefined?undefined:(body instanceof Blob?body:JSON.stringify(body))});
  }).then(function(r){
    if(r.status===204)return null;
    return r.text().then(function(t){var j=null;try{j=t?JSON.parse(t):null}catch(e){}
      if(!r.ok){var m=(j&&(j.message||j.error))||t||('오류 '+r.status);
        if(r.status===401||r.status===403||/row-level security/i.test(m))m='권한이 없습니다. 관리자 계정으로 로그인했는지 확인해 주세요.';
        throw new Error(m)}
      return j});
  });
}
var rest=function(m,t,q,b,x){return api(m,'/rest/v1/'+t+(q?'?'+q:''),b,x)};
function toast(msg,bad){var d=document.createElement('div');d.className='toast'+(bad?' bad':'');d.textContent=msg;document.body.appendChild(d);setTimeout(function(){d.remove()},bad?4500:2200)}

/* ---------- 이미지 업로드 ---------- */
/* 업로드 전 이미지 축소: 긴 변 1920px, JPEG 품질 0.82. 투명한 부분이 없는 PNG·WebP는 JPEG로 바꾸고,
   투명한 이미지는 형식을 유지한 채 크기만 줄입니다. 결과가 원본보다 크면 원본을 그대로 올립니다. (Supabase Cached Egress 절약) */
function shrink(file){
  return new Promise(function(res){
    if(!/^image\/(jpeg|png|webp)$/.test(file.type)){res(file);return}
    var img=new Image(),u=URL.createObjectURL(file);
    img.onload=function(){URL.revokeObjectURL(u);var M=1920,w=img.width,h=img.height,s=Math.min(1,M/Math.max(w,h));
      if(s===1&&file.size<=600*1024){res(file);return}
      var c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);var x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);
      var alpha=false;if(file.type!=='image/jpeg'){try{var d=x.getImageData(0,0,c.width,c.height).data;for(var i=3;i<d.length;i+=4){if(d[i]<255){alpha=true;break}}}catch(err){alpha=true}}
      c.toBlob(function(b){res(b&&b.size<file.size?b:file)},alpha?file.type:'image/jpeg',.82)};
    img.onerror=function(){res(file)};img.src=u;
  });
}
/* 새 주소(upload.)를 아직 못 찾는 DNS가 있으면 Worker 기본 주소로 다시 시도 */
var UPLOAD_URLS=['https://upload.buffuniverse.co.kr/upload','https://shrill-field-55d9.buff-universe.workers.dev/upload'];
function r2put(name,blob,type){
  return token().then(function(t){
    function go(k){return fetch(UPLOAD_URLS[k]+'?name='+encodeURIComponent(name),{method:'POST',headers:{Authorization:'Bearer '+t,apikey:C.key,'Content-Type':type},body:blob}).catch(function(e){if(k+1<UPLOAD_URLS.length)return go(k+1);throw new Error('업로드 서버에 연결하지 못했습니다. ('+e.message+')')})}
    return go(0);
  }).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok||!j.url)throw new Error(j.error||('업로드 실패 ('+r.status+')'));return j.url})});
}
function uploadVideo(file){
  if(file.size>50*1024*1024)return Promise.reject(new Error('영상이 50MB를 넘습니다. 용량을 줄여서(mp4, H.264) 올려 주세요.'));
  var ext=(file.name.split('.').pop()||'mp4').toLowerCase().replace(/[^a-z0-9]/g,'');if(ext==='m4v')ext='mp4';
  var name='videos/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
  return r2put(name,file,file.type||'video/mp4');
}
function upload(file,folder){
  if(file.size>25*1024*1024)return Promise.reject(new Error('파일이 너무 큽니다. (25MB 이하)'));
  return shrink(file).then(function(b){
    var ext=(b.type==='image/png'?'png':b.type==='image/webp'?'webp':'jpg');
    var name=(folder||'misc')+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
    if(b.size>10*1024*1024)throw new Error('이미지가 10MB를 넘습니다. 크기를 줄여서 올려 주세요.');
    return r2put(name,b,b.type||'image/jpeg');
  });
}

/* ---------- 항목 정의 ---------- */
var CAT=[['marketing','마케팅 기획'],['branding','브랜딩 · 디자인'],['photo','사진'],['video','영상']];
var T={
 news:{label:'News',title:'뉴스',order:'sort_order.asc,published_at.desc',hint:'카드를 드래그해서 순서를 바꿉니다. 제목은 두 줄로 입력하세요. (1줄: 대회명 / 2줄: 진행 내용)',
  list:function(r){return{img:r.thumbnail_url,title:r.title_line1+(r.title_line2?' · '+r.title_line2:''),sub:r.category+' · '+(r.published_at||'')}},
  fields:[['category','분류','text',{ph:'Photo · Video · Branding · Notice 등',list:['Photo','Video','Branding','Notice']}],['title_line1','제목 1줄 (여기서 줄이 바뀝니다)','text'],['title_line2','제목 2줄 (비우면 한 줄로 이어집니다)','text'],['title_line1_en','[EN] Title line 1','text',{ph:'English version (비우면 한글 표시)'}],['title_line2_en','[EN] Title line 2','text'],['slug','페이지 주소 (영문 소문자·숫자·하이픈 · 비우면 영문 제목으로 자동)','text',{ph:'예: buff-snu-rugby-kit-sponsor → buffuniverse.co.kr/news-view?…'}],['summary_en','[EN] Summary','textarea',{rows:2}],['body_en','[EN] Body','textarea',{rows:9,help:'영문 본문. 비우면 영문 페이지에 한글 본문이 표시됩니다.'}],['source_tags_en','[EN] Source tags (comma separated)','tags'],['summary','목록 요약문','textarea',{rows:2}],['body','본문','textarea',{rows:9,help:'빈 줄을 넣으면 문단이 나뉩니다. ## 로 시작하는 줄은 소제목입니다. 유튜브·인스타그램(게시물/릴스) 주소만 한 줄로 적으면 영상·게시물이 바로 보입니다. 그 외 주소만 적으면 바로가기 버튼이 됩니다. 출처 박스는 아래 “출처 태그”와 “원문 링크” 칸에 입력하세요.'}],['thumbnail_url','대표 이미지','image'],['thumb_zoom','목록 썸네일 확대·위치 (슬라이더)','thumbframe'],['members','참여 인물','members'],['source_tags','출처 태그 (선택, 쉼표로 구분)','tags',{ph:'원문 기사, 스포츠잡알리오, 스포츠Q 김혜림 객원기자, 2026.06.30'}],['source_url','원문 링크 (선택)','text',{ph:'기사 또는 인스타그램·유튜브 등 SNS 주소 (비워 두면 버튼이 나오지 않습니다)'}],['embeds','인스타그램·유튜브 링크 (선택)','lines',{rows:3,help:'칸 하나에 링크 하나씩 넣고, 더 넣으려면 “+ 링크 추가”를 누르세요. 인스타그램 게시물·릴스, 유튜브 영상 주소를 넣으면 뉴스 본문 아래에 바로 재생·표시됩니다.'}],['published_at','게시일','date'],['related_work_ids','연관 프로젝트 (선택)','workrefs',{help:'뉴스 아래에 카드로 보여줄 프로젝트를 고르세요. 여러 개 추가할 수 있습니다.'}],['published','사이트에 공개','bool'],['sort_order','정렬 순서','int']],
  blank:function(){return{category:'Photo',published:true,sort_order:0,published_at:new Date().toISOString().slice(0,10)}}},
 works:{label:'Works',title:'작업물',order:'sort_order.asc,created_at.asc',hint:'카드를 드래그해서 순서를 바꾸면, 여기 배치한 순서(왼쪽 위 → 오른쪽 아래)가 그대로 Works 페이지에 보입니다. 영상 링크를 넣으면 사이트에 재생 버튼이 생깁니다.',
  list:function(r){return{img:r.thumbnail_url,title:r.title,sub:(r.parent_id?'갤러리 · ':'')+((r.categories&&r.categories.length?r.categories:[r.category]).join(' · '))}},
  fields:[['categories','분류 (브랜딩과 사진을 함께 한 프로젝트는 둘 다 선택)','cats'],['field','분야 (Works ALL / SPORTS / CULTURE)','select',{opts:[['sports','SPORTS (스포츠)'],['culture','LIFESTYLE (공연·행사·제품 등)']]}],['culture_type','LIFESTYLE 유형 (분야가 LIFESTYLE일 때 Works 필터에 사용)','select',{opts:[['','선택 안 함'],['performance','Performance (공연)'],['event','Event (행사)'],['product','Product (제품)'],['other','Other (기타)']]}],['sports','종목 (Works 필터)','sports'],['title','프로젝트명','text'],['title_en','[EN] Project name','text',{ph:'English version (비우면 한글 표시)'}],['parent_id','하위 갤러리','series'],['slug','페이지 주소 (영문 소문자·숫자·하이픈 · 비우면 영문 제목으로 자동)','text',{ph:'예: wlc-u20-jeju-2025 → buffuniverse.co.kr/work?wlc-u20-jeju-2025'}],['client','클라이언트','text',{ph:'예: 포카리스웨트'}],['client_en','[EN] Client','text'],['work_year','기간','text',{ph:'예: 2026 / 2026.09 ~ 2026.10'}],['description','프로젝트 설명','textarea',{rows:6}],['description_en','[EN] Description','textarea',{rows:6}],['thumbnail_url','목록 썸네일 (16:9 권장)','image'],['thumb_zoom','썸네일 확대·위치 (슬라이더)','thumbframe'],['images','상세 이미지','imagelist'],['videos','영상·인스타그램 링크 (YouTube / Instagram 게시물·릴스)','videos'],['press','관련 보도·기사 링크 (보도자료·기사 주소를 넣고 저장하면 작품 페이지에 미리보기 카드로 표시)','press'],['members','참여 멤버','members'],['template','상세 페이지 템플릿','select',{opts:[['1','템플릿 1 (기본)'],['2','템플릿 2 (상세형 · 마케팅/브랜딩 프로젝트 소개)']]}],['sections','[템플릿 2] 섹션 구성 (JSON · 영문은 _en 항목)','json',{rows:16}],['metrics','[템플릿 2] 성과 수치 (JSON · 영문은 _en 항목)','json',{rows:12}],['pdf_url','포트폴리오 PDF 링크 (구글 드라이브 공유 링크)','text',{ph:'https://drive.google.com/file/d/…/view  ("링크가 있는 모든 사용자"로 공유)'}],['published','사이트에 공개','bool'],['sort_order','정렬 순서','int']],
  blank:function(){return{category:'photo',categories:['photo'],field:'sports',published:true,featured:false,sort_order:0,tags:[],images:[],videos:[],members:[],sports:[],template:'1',sections:[],metrics:[],press:[]}}},
 clients:{label:'Clients',title:'고객사',order:'sort_order.asc',hint:'홈 화면 Our Clients 로고 목록입니다. 홈과 같은 순서로 보이며, 한 줄 개수는 고객사 수에 맞춰 4개 또는 5개로 자동 정해집니다(5의 배수는 5개, 4의 배수는 4개). 카드를 드래그해서 순서를 바꿀 수 있습니다. 배경이 투명한 PNG를 권장합니다.',
  list:function(r){return{img:r.logo_url,title:r.name,sub:r.url||'링크 없음',contain:true}},
  fields:[['name','고객사명','text'],['url','링크 (선택)','text'],['logo_url','로고','image'],['published','사이트에 공개','bool'],['sort_order','정렬 순서','int']],
  blank:function(){return{published:true,sort_order:0}}},
 team_members:{label:'팀 소개',title:'팀 소개',order:'sort_order.asc',hint:'홈과 About Us 화면의 팀 소개입니다.',
  list:function(r){return{img:r.avatar_url,title:r.name,sub:r.role,round:true}},
  fields:[['name','이름','text'],['name_en','[EN] Name','text'],['role','직함','text'],['role_en','영문 직무','text'],['avatar_url','프로필 원형 사진','image'],['photo_url','대표 큰 사진 (4:5 권장)','image'],['lead','대표 문장 (강조)','textarea',{rows:3}],['body','소개','textarea',{rows:3}],['social','SNS 링크 (아이콘으로 표시)','social'],['education','학력','textarea',{rows:2}],['career','경력','textarea',{rows:4}],['published','사이트에 공개','bool'],['sort_order','정렬 순서','int']],
  blank:function(){return{published:true,sort_order:0}}},
 career_positions:{label:'Careers 포지션',title:'모집 포지션',order:'sort_order.asc',hint:'Careers 페이지의 포지션 카드입니다. “모집 중”을 끄면 사이트에서 숨겨집니다.',
  list:function(r){return{title:r.title,sub:r.description}},
  fields:[['title','포지션명','text'],['description','설명','textarea',{rows:2}],['description_en','[EN] Description','textarea',{rows:2}],['is_open','모집 중','bool'],['sort_order','정렬 순서','int']],
  blank:function(){return{is_open:true,sort_order:0}}}
};
var SETTINGS=[['career_headline','Careers 큰 제목','text','“BUFF”로 시작하면 로고 이미지로 표시됩니다.'],['career_subtext','Careers 안내 문구','textarea'],['career_team_note','함께 성장 안내문','textarea'],['partner_text','파트너 등록 안내문','textarea'],['contact_email','채용·문의 이메일','text']];
window.buffRest=rest;window.buffToast=toast;
/* 작업물 입력 화면: 국문 위주로 묶고, 자동으로 채워지는 영문·고급 설정은 접어 둠 */
(function(){
  var by={};T.works.fields.forEach(function(f){by[f[0]]=f});
  function F_(k,label,extra){var f=by[k]?by[k].slice():[k,label,'text'];if(label)f[1]=label;if(extra){f[3]=Object.assign({},f[3]||{},extra)}return f}
  T.works.fields=[
    ['_g','기본 정보','L'],
    F_('title','프로젝트명'),F_('client','클라이언트'),F_('work_year','연도 (기간)'),F_('description','프로젝트 설명'),
    ['_g','갤러리 (시리즈별로 나눠 올릴 때)','L'],F_('parent_id','갤러리'),
    ['_g','분류','L'],
    F_('field','분야',{opts:[['sports','SPORTS'],['culture','LIFESTYLE (공연·행사·제품 등)']]}),
    F_('sports','종목',{when:function(F){return F.field!=='culture'}}),
    F_('culture_type','유형',{when:function(F){return F.field==='culture'}}),
    F_('categories','작업 분류 (여러 개 선택 가능)'),
    ['_g','사진 · 영상','R'],
    F_('thumbnail_url','목록 썸네일 (16:9 권장 · 비워 두면 유튜브 영상 썸네일 자동 사용)'),F_('thumb_zoom','썸네일 확대 · 위치'),
    F_('images','상세 이미지'),F_('videos','영상 링크 (YouTube · Instagram)'),F_('press','관련 보도 링크 (보도자료 · 기사 주소)'),
    ['_g','참여 · 공개','L'],
    F_('members','참여 멤버'),F_('published','사이트에 공개'),
    ['_g','영문 · 페이지 주소 — 저장하면 자동으로 채워집니다 (고칠 때만 열어 주세요)','fold'],
    F_('title_en','[EN] 프로젝트명'),F_('series_name_en','[EN] 갤러리 이름 (하위 갤러리일 때만)'),F_('client_en','[EN] 클라이언트'),['work_year_en','[EN] 연도','text'],F_('description_en','[EN] 프로젝트 설명'),
    F_('slug','페이지 주소 (비워 두면 자동 생성 · 한 번 정해지면 바꾸지 않는 걸 권장)'),
    ['_g','고급 설정','fold'],
    F_('template','상세 페이지 템플릿'),F_('sections','[템플릿 2] 섹션 구성 (JSON)'),F_('metrics','[템플릿 2] 성과 수치 (JSON)'),F_('pdf_url','포트폴리오 PDF 링크'),F_('sort_order','정렬 순서 (목록에서 드래그로도 바꿀 수 있음)')
  ];
})();
var TABS=[
  ['home','메인'],['news','NEWS'],['works','WORKS'],['clients','CLIENTS'],
  ['career_positions','CAREERS'],['team_members','ABOUT US'],['invoice','인보이스'],['quotation','견적서'],['contract','계약서'],['partners','파트너 관리']
];
var CAREER_TABS=[['career_positions','채용 공고'],['settings','페이지 문구']];
var DOC_TABS={invoice:'inv',quotation:'qt'};
/* 탭별 주소: /admin/#works 처럼 탭마다 고유 주소를 갖는다 (새로고침·뒤로가기·북마크 가능) */
var TAB_SLUG={home:'home',news:'news',works:'works',clients:'clients',career_positions:'careers',settings:'careers-text',team_members:'about',invoice:'invoice',quotation:'quotation',contract:'contract',partners:'partners'};
function hashParts(){var h=location.hash.replace(/^#\/?/,''),i=h.indexOf('/');try{h=decodeURIComponent(h)}catch(e){}i=h.indexOf('/');return i<0?[h,'']:[h.slice(0,i),h.slice(i+1)]}
function tabFromHash(){var h=hashParts()[0].toLowerCase();for(var k in TAB_SLUG)if(TAB_SLUG[k]===h||k===h)return k;return ''}
var cur=tabFromHash()||'home', cache={}, navigation=0;
var lastSub=hashParts()[1];
/* 개별 문서 주소: /admin/#invoice/<id>, #quotation/<id>, #contract/<id>, 새 문서는 /new */
window.buffRoute={nav:'click',
  sub:function(){return hashParts()[1]},
  set:function(sub,replace){sub=sub==null?'':String(sub);var h='#'+TAB_SLUG[cur]+(sub?'/'+encodeURIComponent(sub):'');lastSub=sub;if(location.hash===h||(!sub&&location.hash==='#'+TAB_SLUG[cur]))return;try{history[replace?'replaceState':'pushState'](null,'',h)}catch(e){}}
};
window.addEventListener('hashchange',function(){var k=tabFromHash(),sub=hashParts()[1];if(!k||$('#app').classList.contains('hide'))return;if(k!==cur||sub!==lastSub){lastSub=sub;go(k,true)}});

/* ---------- 화면 ---------- */
function show(on){$('#login').classList.toggle('hide',on);$('#app').classList.toggle('hide',!on);$('#viewsite').classList.toggle('hide',!on);$('#logout').classList.toggle('hide',!on);if(on)go(cur,!!tabFromHash())}
function renderTabs(target,tabs,active){
  target.innerHTML=tabs.map(function(tab){
    var selected=tab[0]===active;
    return '<button type="button" data-k="'+tab[0]+'"'+(selected?' class="on" aria-current="page"':'')+'>'+esc(tab[1])+'</button>';
  }).join('');
  [].forEach.call(target.children,function(button){button.onclick=function(){go(button.getAttribute('data-k'))}});
}
function drawTabs(){
  var careers=cur==='career_positions'||cur==='settings', subTabs=$('#career-tabs');
  renderTabs($('#tabs'),TABS,careers?'career_positions':cur);
  subTabs.hidden=!careers;
  if(careers)renderTabs(subTabs,CAREER_TABS,cur);
}
function go(k,fromHash){
  var request=++navigation, documents=DOC_TABS[k];
  window.buffRoute.nav=fromHash?'hash':'click';
  if(!fromHash&&TAB_SLUG[k]&&location.hash!=='#'+TAB_SLUG[k]){try{history[location.hash?'pushState':'replaceState'](null,'','#'+TAB_SLUG[k])}catch(e){location.hash=TAB_SLUG[k]}lastSub=''}
  try{var tn=(TABS.concat(CAREER_TABS).filter(function(t){return t[0]===k})[0]||[])[1];if(tn)document.title='BUFF 관리자 · '+tn}catch(e){}
  var settled=window.closeInvoiceTab?window.closeInvoiceTab():Promise.resolve();
  cur=k;drawTabs();$('#main').innerHTML='<div class="empty">불러오는 중…</div>';
  settled.then(function(){
    if(request!==navigation)return;
    if(documents)return window.openInvoiceTab(documents);
    if(k==='contract')return window.openContractTab();
    if(k==='partners')return window.openPartnersTab();
    if(k==='settings')return drawSettings();
    if(k==='home')return drawHome();
    return drawList(k);
  }).catch(function(e){
    if(request===navigation)$('#main').innerHTML='<div class="empty">'+esc(e.message)+'</div>';
  });
}

function drawList(k){
  var d=T[k];
  return rest('GET',k,'select=*&order='+d.order).then(function(rows){
    if(cur!==k)return;
    cache[k]=rows;
    var h='<div class="bar"><h2>'+esc(d.title)+'</h2><button class="btn" id="add">+ 새로 추가</button></div><p class="hint">'+esc(d.hint)+'</p>';
    if(!rows.length)h+='<div class="empty">아직 항목이 없습니다.</div>';
    var grid=(k==='works'||k==='clients'),cn=rows.length,cc=cn%5===0?5:cn%4===0?4:((4-cn%4)%4<(5-cn%5)%5?4:5);if(grid&&rows.length)h+=(k==='clients'?'<style>.cgrid{grid-template-columns:repeat(var(--cc,5),minmax(0,1fr));gap:12px}.cgrid .row{padding:10px}.cgrid .row img{aspect-ratio:16/10;object-fit:contain!important;padding:12% 14%!important;box-sizing:border-box;background:#fff!important;border:1px solid #eee!important}.cgrid .grip{top:14px;left:14px;height:24px;padding:0 8px;font-size:13px}.cgrid .chip{top:14px;right:14px;font-size:11px}.cgrid .row .t{margin:8px 2px;text-align:center}.cgrid .row .t b{font-size:14px}.cgrid .row .t span{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cgrid .acts{gap:6px}.cgrid .acts .btn{padding-left:0;padding-right:0}@media(max-width:1100px){.cgrid{grid-template-columns:repeat(4,minmax(0,1fr))}}@media(max-width:800px){.cgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:520px){.cgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>':'')+'<div class="rgrid'+(k==='clients'?' cgrid" style="--cc:'+cc+(cc===4?';max-width:900px':''):'')+'">';
    rows.forEach(function(r,i){
      var v=d.list(r),pub=('published' in r)?r.published:r.is_open;
      h+='<div class="row" draggable="true" data-i="'+i+'"><span class="grip" title="드래그해서 순서 변경">⠿'+(grid?'<em>'+(i+1)+'</em>':'')+'</span>'+(v.img?'<img src="'+esc(srcUrl(v.img))+'" alt="" style="'+(v.contain?'object-fit:contain;padding:6px;background:#fff;border:1px solid #eee;':'')+(v.round?'width:54px;border-radius:50%;':'')+'">':'<div class="ph"></div>')
      +'<div class="t"><b>'+esc(v.title)+'</b><span>'+esc(v.sub||'')+'</span></div>'
      +'<span class="chip '+(pub?'on':'')+'">'+(pub?(k==='career_positions'?'모집 중':'공개'):(k==='career_positions'?'마감':'비공개'))+'</span>'
      +'<div class="acts"><button class="btn line sm" data-a="edit" data-i="'+i+'">수정</button><button class="btn danger sm" data-a="del" data-i="'+i+'">삭제</button></div></div>';
    });
    if(grid&&rows.length)h+='</div>';
    $('#main').innerHTML=h;
    $('#add').onclick=function(){openForm(k,d.blank())};
    dragList($('#main'),rows,k);
    [].forEach.call($('#main').querySelectorAll('[data-a]'),function(b){b.onclick=function(){
      var i=+b.getAttribute('data-i'),a=b.getAttribute('data-a'),r=rows[i];
      if(a==='edit')openForm(k,JSON.parse(JSON.stringify(r)));
      else if(a==='del'){if(confirm('“'+d.list(r).title+'” 항목을 삭제할까요?\n삭제하면 되돌릴 수 없습니다.'))rest('DELETE',k,'id=eq.'+r.id).then(function(){toast('삭제했습니다.');drawList(k)}).catch(function(e){toast(e.message,1)})}
      else move(k,rows,i,a==='up'?-1:1);
    }});
  });
}
function dragList(root,rows,k){
  var from=null;
  [].forEach.call(root.querySelectorAll('.row[draggable]'),function(el){
    el.ondragstart=function(e){from=+el.getAttribute('data-i');el.classList.add('dragging');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',String(from))}catch(x){}};
    el.ondragend=function(){el.classList.remove('dragging');[].forEach.call(root.querySelectorAll('.over'),function(o){o.classList.remove('over')})};
    el.ondragover=function(e){if(from===null)return;e.preventDefault();el.classList.add('over')};
    el.ondragleave=function(){el.classList.remove('over')};
    el.ondrop=function(e){e.preventDefault();var to=+el.getAttribute('data-i');if(from===null||from===to){from=null;return}
      var arr=rows.slice(),m=arr.splice(from,1)[0];arr.splice(to,0,m);from=null;
      var jobs=[];arr.forEach(function(r,n){if(r.sort_order!==n+1)jobs.push(rest('PATCH',k,'id=eq.'+r.id,{sort_order:n+1}))});
      Promise.all(jobs).then(function(){toast('순서를 바꿨습니다.');drawList(k)}).catch(function(err){toast(err.message,1)})};
  });
}
function move(k,rows,i,dir){
  var a=rows[i],b=rows[i+dir];if(!b)return;
  if(k==='works'){if(a.category!==b.category)return;rows=rows.filter(function(r){return r.category===a.category});i=rows.indexOf(a)}
  /* 순서값이 같을 수 있어 같은 목록 안에서 현재 화면 순서대로 다시 번호 매깁니다 */
  var arr=rows.slice();arr[i]=rows[i+dir];arr[i+dir]=a;
  var jobs=[];arr.forEach(function(r,n){if(r.sort_order!==n+1||r===a||r===b)jobs.push(rest('PATCH',k,'id=eq.'+r.id,{sort_order:n+1}))});
  Promise.all(jobs).then(function(){drawList(k)}).catch(function(e){toast(e.message,1)});
}

/* ---------- 입력 폼 ---------- */
function openForm(k,data){
  var d=T[k],isNew=!data.id,F=data;
  Promise.all([(k==='news'||k==='works')?rest('GET','works','select=id,title,category,parent_id&order=title.asc'):null,(k==='works'||k==='news')?rest('GET','team_members','select=name&order=sort_order.asc'):null]).then(function(ex){
    var works=ex[0]||[],team=ex[1]||[];
    var h='<div class="ov"><div class="panel"><h3>'+(k==='works'&&F.parent_id?'갤러리'+(isNew?' 추가':' 편집')+(function(){var p=works.filter(function(x){return x.id===F.parent_id})[0];return p?' <span style="font-weight:500;color:#6E6E73">· '+esc(p.title)+'</span>':''})():esc(d.title)+(isNew?' 추가':' 수정'))+'</h3><div id="fe"></div><div class="err" id="ferr"></div><div class="foot"><button class="btn line" id="cancel">취소</button><button class="btn" id="save">저장</button></div></div></div>';
    $('#modal').innerHTML=h;
    var F0=JSON.parse(JSON.stringify(F)),F1='';
    var box=$('#fe');
    if(!document.getElementById('fg-css')){var gs=document.createElement('style');gs.id='fg-css';gs.textContent='.fg-h{margin:26px 0 12px;padding-top:18px;border-top:1px solid #E5E5EA;font-size:15px;font-weight:700;color:#1D1D1F}#fe>.fg-h:first-child{margin-top:4px;padding-top:0;border-top:0}.panel.wide{max-width:1180px}.fcols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0;align-items:stretch}.fcol>.fg-h:first-child{margin-top:4px;padding-top:0;border-top:0}.fcol:first-child{padding-right:40px}.fcol:last-child{padding-left:40px;border-left:1px solid #E5E5EA}@media(max-width:960px){.fcols{grid-template-columns:1fr}.fcol:first-child{padding-right:0}.fcol:last-child{padding-left:0;border-left:0}.fcol:last-child>.fg-h:first-child{margin-top:26px;padding-top:18px;border-top:1px solid #E5E5EA}}details.fg{margin:22px 0 0;border:1px solid #E5E5EA;border-radius:12px;padding:0 16px;background:#FAFAFA}details.fg>summary{cursor:pointer;padding:14px 0;font-size:14px;font-weight:600;color:#6E6E73;list-style:none}details.fg>summary::-webkit-details-marker{display:none}details.fg>summary:before{content:"▸ ";color:#86868B}details.fg[open]>summary:before{content:"▾ "}details.fg[open]{padding-bottom:12px}';document.head.appendChild(gs)}
    var cur=box,conds=[],cols=null;
    if(d.fields.some(function(f){return f[0]==='_g'&&(f[2]==='L'||f[2]==='R')})){$('.panel').classList.add('wide');cols=document.createElement('div');cols.className='fcols';cols.innerHTML='<div class="fcol"></div><div class="fcol"></div>';box.appendChild(cols)}
    d.fields.forEach(function(f){
      if(f[0]==='_g'){if(f[2]==='fold'){var dt=document.createElement('details');dt.className='fg';dt.innerHTML='<summary>'+esc(f[1])+'</summary>';box.appendChild(dt);cur=dt}else{var par=cols&&(f[2]==='L'||f[2]==='R')?cols.children[f[2]==='L'?0:1]:box;var hh=document.createElement('div');hh.className='fg-h';hh.textContent=f[1];par.appendChild(hh);cur=par}return}
      var el=field(f,F,{works:works,team:team});cur.appendChild(el);if(f[3]&&f[3].when)conds.push([el,f[3].when]);
    });
    function refresh(){conds.forEach(function(c){c[0].style.display=c[1](F)?'':'none'})}
    F1=JSON.stringify(F);window.__formDirty=function(){return JSON.stringify(F)!==F1};
    refresh();['change','input','click'].forEach(function(ev){box.addEventListener(ev,function(){setTimeout(refresh,0)})});
    $('#cancel').onclick=function(){if(k==='works')drawList(k);close()};
    if(k==='works'&&F.parent_id){
      var bk=document.createElement('button');bk.type='button';bk.className='btn line';bk.textContent='‹ 프로젝트로';bk.style.marginRight='auto';
      $('.foot').insertBefore(bk,$('#cancel'));
      bk.onclick=function(){
        if(window.__formDirty()&&!confirm('저장하지 않은 내용이 사라집니다. 프로젝트 창으로 돌아갈까요?'))return;
        rest('GET','works','select=*&id=eq.'+F.parent_id).then(function(r){if(r&&r[0])openForm('works',r[0]);else toast('프로젝트를 찾지 못했습니다.',true)}).catch(function(e){toast(e.message,true)});
      };
    }
    $('.ov').addEventListener('mousedown',function(e){if(e.target===this&&confirm('작성 중인 내용이 사라집니다. 닫을까요?'))close()});
    /* 저장만 하고 창은 그대로 둠. 바뀐 내용이 없으면 null, 저장했으면 true */
    function persist(){
      var body={};d.fields.forEach(function(f){if(f[0].charAt(0)==='_')return;body[f[0]]=F[f[0]]===undefined?null:F[f[0]]});
      ['published_at','work_id','url','thumbnail_url'].forEach(function(n){if(body[n]==='')body[n]=null});
      if('thumb_zoom' in body){body.thumb_x=F.thumb_x==null?50:F.thumb_x;body.thumb_y=F.thumb_y==null?50:F.thumb_y}
      if(k==='works'){var cs0=(body.categories&&body.categories.length)?body.categories:[F.category||'photo'];body.categories=cs0;body.category=cs0[0]}
      if(k==='works'&&'parent_id' in body){if(!body.parent_id)body.parent_id=null;body.series_order=body.parent_id?(F.series_order||0):0;body.series_name=body.parent_id?((F.series_name||'').trim()||null):null}
      if(k==='works'){if(!body.template)body.template='1';if(!Array.isArray(body.sections))body.sections=[];if(!Array.isArray(body.metrics))body.metrics=[]}
      if(k==='works'){
        if(body.description==null&&(isNew||'description' in body))body.description='';
        ['images','members','tags','sports'].forEach(function(n){if(n in body&&!Array.isArray(body[n]))body[n]=[]});
        ['videos','press'].forEach(function(n){if(n in body&&!Array.isArray(body[n]))body[n]=[]});
        if(!String(body.title==null?'':body.title).trim()){
          var pt=F.parent_id?((works.filter(function(x){return x.id===F.parent_id})[0]||{}).title||''):'',sn=(F.series_name||'').trim();
          if(F.parent_id&&(pt||sn))body.title=(pt+' '+sn).trim();
          else return Promise.reject(new Error('프로젝트명을 입력해 주세요.'));
        }
      }
      if(body.videos)body.videos=body.videos.filter(function(v){return v.url&&v.url.trim()});
      if('slug' in body){var sg=function(x){return String(x||'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60).replace(/-+$/,'')};var sv=sg(body.slug)||sg(body.title_en||((body.title_line1_en||'')+' '+(body.title_line2_en||'')));body.slug=sv||null}
      if(!isNew){var ch={};Object.keys(body).forEach(function(n){var o=F0[n]===undefined?null:F0[n];if(JSON.stringify(body[n])!==JSON.stringify(o))ch[n]=body[n]});body=ch;if(!Object.keys(body).length)return Promise.resolve(null)}
      var req=isNew?rest('POST',k,'',body,{Prefer:'return=representation'}):rest('PATCH',k,'id=eq.'+F.id,body,{Prefer:'return=minimal'});
      return req.then(function(r){if(isNew&&r&&r[0]){F.id=r[0].id;isNew=false}F0=JSON.parse(JSON.stringify(F));F1=JSON.stringify(F);return true});
    }
    window.__formSave=persist;
    $('#save').onclick=function(){
      var btn=this;btn.disabled=true;btn.textContent='저장 중…';$('#ferr').textContent='';
      var p;try{p=persist()}catch(e){p=Promise.reject(e)}
      p.then(function(saved){
        if(!saved&&!(k==='works'&&F.parent_id)){close();toast('바뀐 내용이 없어 저장하지 않았습니다.');return}
        if(!saved){rest('GET','works','select=*&id=eq.'+F.parent_id).then(function(r){if(r&&r[0])openForm('works',r[0]);else close()}).catch(close);return}
        var pid=k==='works'&&F.parent_id;toast('저장했습니다. 사이트에 바로 반영됩니다.');drawList(k);
        if(pid)rest('GET','works','select=*&id=eq.'+pid).then(function(r){if(r&&r[0])openForm('works',r[0]);else close()}).catch(close);else close();
      }).catch(function(e){$('#ferr').textContent=/slug/.test(e.message)?'페이지 주소가 다른 항목과 겹치거나 형식이 맞지 않습니다. 영문 소문자·숫자·하이픈(-)만 써 주세요.':e.message;btn.disabled=false;btn.textContent='저장'});
    };
  });
}
function close(){$('#modal').innerHTML=''}
function ytId(u){var m=String(u||'').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);return m?m[1]:''}
function srcUrl(u){return /^https?:/.test(u)?u:'../'+u}

function field(f,F,ctx){
  var key=f[0],type=f[2],o=f[3]||{},w=document.createElement('div');
  var lab=function(t){var l=document.createElement('label');l.textContent=t;return l};
  if(type==='bool'){w.className='chk';w.innerHTML='<input type="checkbox" '+(F[key]?'checked':'')+'><span>'+esc(f[1])+'</span>';w.firstChild.onchange=function(){F[key]=this.checked};return w}
  w.appendChild(lab(f[1]));
  var inp;
  if(type==='text'||type==='date'||type==='int'){
    inp=document.createElement('input');inp.type=type==='int'?'number':type==='date'?'date':'text';inp.value=F[key]==null?'':F[key];if(o.ph)inp.placeholder=o.ph;
    if(o.list){var dl=document.createElement('datalist');dl.id='dl_'+key;dl.innerHTML=o.list.map(function(x){return '<option value="'+esc(x)+'">'}).join('');w.appendChild(dl);inp.setAttribute('list',dl.id)}
    inp.oninput=function(){F[key]=type==='int'?(this.value===''?0:parseInt(this.value,10)):this.value};w.appendChild(inp);
  }else if(type==='lines'){var box=document.createElement('div');w.appendChild(box);if(!Array.isArray(F[key]))F[key]=[];
    (function draw(){var arr=F[key];if(!arr.length)arr.push('');
      box.innerHTML=arr.map(function(u,i){return '<div style="display:flex;gap:8px;margin-bottom:8px"><input type="text" placeholder="https://www.instagram.com/reel/… 또는 https://youtu.be/…" value="'+esc(u)+'" data-i="'+i+'" style="flex:1;min-width:0"><button type="button" class="btn danger sm" data-r="'+i+'">삭제</button></div>'}).join('')+'<button type="button" class="btn line sm" data-add="1">+ 링크 추가</button>';
      [].forEach.call(box.querySelectorAll('input[data-i]'),function(el){el.oninput=function(){arr[+el.getAttribute('data-i')]=el.value.trim()}});
      [].forEach.call(box.querySelectorAll('[data-r]'),function(b){b.onclick=function(){arr.splice(+b.getAttribute('data-r'),1);draw()}});
      box.querySelector('[data-add]').onclick=function(){arr.push('');draw();var ins=box.querySelectorAll('input[data-i]');ins[ins.length-1].focus()}})()}
  else if(type==='textarea'){inp=document.createElement('textarea');inp.rows=o.rows||4;inp.value=F[key]||'';inp.oninput=function(){F[key]=this.value};w.appendChild(inp)}
  else if(type==='json'){inp=document.createElement('textarea');inp.rows=o.rows||12;inp.spellcheck=false;inp.style.cssText='font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.5;white-space:pre;overflow:auto';
    inp.value=JSON.stringify(F[key]==null?[]:F[key],null,2);var jm=document.createElement('div');jm.style.cssText='font-size:12px;color:#d33;margin-top:4px;min-height:16px';
    inp.oninput=function(){try{F[key]=JSON.parse(this.value);this.style.borderColor='';jm.textContent=''}catch(e){this.style.borderColor='#d33';jm.textContent='JSON 형식 오류 — 고치기 전까지 이 칸은 저장되지 않습니다 ('+e.message+')'}};w.appendChild(inp);w.appendChild(jm)}
  else if(type==='series'){
    var sw=document.createElement('div');w.appendChild(sw);
    var note=function(t){var d=document.createElement('div');d.style.cssText='font-size:12px;color:#6E6E73;margin-top:6px;line-height:1.5';d.textContent=t;return d};
    var parentPicker=function(box){
      var row=document.createElement('div');row.style.cssText='display:flex;gap:8px;align-items:center';
      var sel=document.createElement('select');sel.style.cssText='flex:1;min-width:0';
      var opts=(ctx.works||[]).filter(function(x){return x.id!==F.id&&!x.parent_id});
      sel.innerHTML='<option value="">없음 (하위 갤러리 아님)</option>'+opts.map(function(x){return '<option value="'+x.id+'"'+(F.parent_id===x.id?' selected':'')+'>'+esc(x.title)+'</option>'}).join('');
      var num=document.createElement('input');num.type='number';num.min='0';num.placeholder='순서';num.title='갤러리 순서 (작은 수가 먼저)';num.style.cssText='width:90px';num.value=F.series_order?F.series_order:'';
      var nm=document.createElement('input');nm.type='text';nm.placeholder='갤러리 이름 (예: 1주차 · 예선 · 결승) — 비우면 프로젝트명이 표시됩니다';nm.value=F.series_name||'';nm.style.cssText='margin-top:8px;width:100%;box-sizing:border-box';
      var upd=function(){F.parent_id=sel.value||null;F.series_order=num.value===''?0:(parseInt(num.value,10)||0);num.disabled=nm.disabled=!sel.value};
      sel.onchange=upd;num.oninput=upd;nm.oninput=function(){F.series_name=this.value};num.disabled=nm.disabled=!F.parent_id;
      row.appendChild(sel);row.appendChild(num);box.appendChild(row);box.appendChild(nm);
    };
    if(F.parent_id){
      sw.appendChild(note('이 작품은 아래 대회의 하위 갤러리입니다. 대회 페이지에 갤러리 카드로 나오고, Works 목록에서는 숨겨집니다. 오른쪽 칸은 순서(작은 수가 먼저), 아래 칸은 카드에 보일 갤러리 이름입니다.'));
      var pb=document.createElement('div');pb.style.marginTop='8px';sw.appendChild(pb);parentPicker(pb);
    }else{
      var list=document.createElement('div');sw.appendChild(list);
      var add=document.createElement('button');add.type='button';add.className='btn line sm';add.textContent='+ 갤러리 생성하기';add.style.marginTop='10px';sw.appendChild(add);
      sw.appendChild(note('한 대회 안에 사진 묶음이 여러 개일 때(예: SERIES 1~4, 예선·결승) 사용합니다. 갤러리는 Works 목록에는 안 보이고, 이 대회 페이지에 카드로 나옵니다. 갤러리마다 설명·사진·영상을 따로 입력할 수 있습니다.'));
      var kids=[];
      if(F.id){
        list.innerHTML='<div style="font-size:13px;color:#6E6E73">불러오는 중…</div>';
        var kth=function(x){var u=x.thumbnail_url||(x.images||[])[0]||'';if(!u){var v=(x.videos||[]).filter(function(v){return v&&(v.poster||ytId(v.url))})[0];if(v)u=v.poster||'https://i.ytimg.com/vi/'+ytId(v.url)+'/mqdefault.jpg'}if(!u)return '';u=srcUrl(u);return /^https?:.*\.(jpe?g|png|webp)(\?|$)/i.test(u)&&!/ytimg/.test(u)?'https://wsrv.nl/?url='+encodeURIComponent(u)+'&w=480&output=webp&q=75':u};
        var autoSave=function(){var p;try{p=window.__formSave?window.__formSave():Promise.resolve(null)}catch(e){p=Promise.reject(e)}return p.then(function(sv){if(sv)toast('프로젝트를 자동 저장했습니다.')})};
        var openKid=function(id){
          autoSave().then(function(){return rest('GET','works','select=*&id=eq.'+id)}).then(function(r){if(r&&r[0])openForm('works',r[0])}).catch(function(e){toast('프로젝트 저장 실패: '+e.message,true)})};
        var drawKids=function(){
          list.innerHTML=kids.length?'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px">'+kids.map(function(x,i){var t=kth(x),n=(x.images||[]).length;
            return '<div style="border:1px solid #E5E5EA;border-radius:14px;overflow:hidden;background:#fff;display:flex;flex-direction:column">'
            +'<div data-kid="'+x.id+'" title="눌러서 갤러리 편집" style="position:relative;aspect-ratio:16/9;background:#F5F5F7;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#8E8E93;font-size:12px">'+(t?'<img src="'+esc(t)+'" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:'+(x.thumb_x==null?50:x.thumb_x)+'% '+(x.thumb_y==null?50:x.thumb_y)+'%">':'썸네일 없음')
            +'<span style="position:absolute;left:8px;top:8px;min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;border-radius:11px;background:rgba(0,0,0,.72);color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center">'+(i+1)+'</span>'
            +'<span style="position:absolute;right:8px;bottom:8px;padding:3px 8px;border-radius:10px;background:rgba(0,0,0,.72);color:#fff;font-size:11px">사진 '+n+'</span></div>'
            +'<div style="padding:10px;display:flex;flex-direction:column;gap:8px">'
            +'<input type="text" value="'+esc(x.series_name||'')+'" placeholder="갤러리 이름 (예: SERIES '+(i+1)+')" data-nm="'+x.id+'" style="padding:8px 10px;font-size:14px;font-weight:700">'
            +'<label style="display:flex;align-items:center;gap:6px;font-size:13px;color:#424245;margin:0;cursor:pointer"><input type="checkbox" data-pub="'+x.id+'"'+(x.published?' checked':'')+' style="width:auto;margin:0">사이트에 공개</label>'
            +'<div style="display:flex;gap:6px"><button type="button" class="btn line sm" data-up="'+i+'"'+(i?'':' disabled')+' title="앞으로" style="padding:7px 10px">←</button><button type="button" class="btn line sm" data-dn="'+i+'"'+(i<kids.length-1?'':' disabled')+' title="뒤로" style="padding:7px 10px">→</button><button type="button" class="btn sm" data-kid="'+x.id+'" style="flex:1">편집</button></div>'
            +'</div></div>'}).join('')+'</div><div style="font-size:12px;color:#6E6E73;margin-top:10px;line-height:1.5">이름·공개·순서(← →)는 바꾸는 즉시 저장됩니다. 설명·사진·영상·썸네일은 카드를 눌러 편집하고, 저장하면 이 프로젝트 창으로 돌아옵니다.</div>':'<div style="font-size:13px;color:#6E6E73">아직 갤러리가 없습니다. 아래 "+ 갤러리 생성하기"로 만들어 보세요.</div>';
          var patch=function(id,body,msg,undo){rest('PATCH','works','id=eq.'+id,body,{Prefer:'return=minimal'}).then(function(){kids.forEach(function(x){if(x.id===id)Object.assign(x,body)});toast(msg)}).catch(function(e){toast(e.message,true);if(undo)undo()})};
          [].forEach.call(list.querySelectorAll('[data-nm]'),function(el){el.onchange=function(){patch(el.getAttribute('data-nm'),{series_name:el.value.trim()||null},'갤러리 이름을 저장했습니다.')}});
          [].forEach.call(list.querySelectorAll('[data-pub]'),function(el){el.onchange=function(){var on=el.checked;patch(el.getAttribute('data-pub'),{published:on},on?'공개로 바꿨습니다.':'비공개로 바꿨습니다.',function(){el.checked=!on})}});
          var move=function(i,d){var j=i+d;if(j<0||j>=kids.length)return;var t=kids[i];kids[i]=kids[j];kids[j]=t;
            Promise.all(kids.map(function(x,n){x.series_order=n+1;return rest('PATCH','works','id=eq.'+x.id,{series_order:n+1},{Prefer:'return=minimal'})})).then(function(){toast('순서를 저장했습니다.')}).catch(function(e){toast(e.message,true)});drawKids()};
          [].forEach.call(list.querySelectorAll('[data-up]'),function(b){b.onclick=function(){move(+b.getAttribute('data-up'),-1)}});
          [].forEach.call(list.querySelectorAll('[data-dn]'),function(b){b.onclick=function(){move(+b.getAttribute('data-dn'),1)}});
          [].forEach.call(list.querySelectorAll('[data-kid]'),function(b){b.onclick=function(){openKid(b.getAttribute('data-kid'))}});
        };
        rest('GET','works','select=id,title,series_name,series_order,published,thumbnail_url,thumb_x,thumb_y,images,videos&parent_id=eq.'+F.id+'&order=series_order.asc,created_at.asc').then(function(r){kids=r||[];drawKids()}).catch(function(e){list.textContent='갤러리를 불러오지 못했습니다: '+e.message});
      }
      add.onclick=function(){
        var p;try{p=window.__formSave?window.__formSave():Promise.resolve(null)}catch(e){p=Promise.reject(e)}
        p.then(function(sv){
          if(sv)toast('프로젝트를 자동 저장했습니다.');
          if(!F.id){toast('먼저 프로젝트명을 입력해 주세요.',true);return}
          var max=kids.reduce(function(m,x){return Math.max(m,x.series_order||0)},0);
          var d=T.works.blank();
          Object.assign(d,{parent_id:F.id,series_order:max+1,series_name:'',work_year:F.work_year||'',categories:(F.categories||[]).slice(),category:F.category,field:F.field,culture_type:F.culture_type||null,sports:(F.sports||[]).slice(),client:F.client||'',client_en:F.client_en||''});
          openForm('works',d);
        }).catch(function(e){toast(e.message,true)});
      };
      var mv=document.createElement('details');mv.style.marginTop='12px';mv.innerHTML='<summary style="cursor:pointer;font-size:13px;color:#6E6E73">이 작품을 다른 대회의 하위 갤러리로 넣기</summary>';
      var mb=document.createElement('div');mb.style.marginTop='8px';mv.appendChild(mb);parentPicker(mb);sw.appendChild(mv);
    }
  }
  else if(type==='select'){inp=document.createElement('select');inp.innerHTML=o.opts.map(function(x){return '<option value="'+x[0]+'"'+(F[key]===x[0]?' selected':'')+'>'+esc(x[1])+'</option>'}).join('');inp.onchange=function(){F[key]=this.value};w.appendChild(inp)}
  else if(type==='workrefs'){var wb=document.createElement('div');w.appendChild(wb);if(!Array.isArray(F[key]))F[key]=[];
    (function draw(){var arr=F[key];if(!arr.length)arr.push('');
      wb.innerHTML=arr.map(function(id,i){return '<div style="display:flex;gap:8px;margin-bottom:8px"><select data-i="'+i+'" style="flex:1;min-width:0"><option value="">프로젝트 선택</option>'+ctx.works.map(function(x){return '<option value="'+x.id+'"'+(id===x.id?' selected':'')+'>'+esc(x.title)+'</option>'}).join('')+'</select><button type="button" class="btn danger sm" data-r="'+i+'">삭제</button></div>'}).join('')+'<button type="button" class="btn line sm" data-add="1">+ 프로젝트 추가</button>';
      [].forEach.call(wb.querySelectorAll('select[data-i]'),function(el){el.onchange=function(){arr[+el.getAttribute('data-i')]=el.value}});
      [].forEach.call(wb.querySelectorAll('[data-r]'),function(b){b.onclick=function(){arr.splice(+b.getAttribute('data-r'),1);draw()}});
      wb.querySelector('[data-add]').onclick=function(){arr.push('');draw()}})()}
  else if(type==='workref'){inp=document.createElement('select');inp.innerHTML='<option value="">연결 안 함</option>'+ctx.works.map(function(x){return '<option value="'+x.id+'"'+(F[key]===x.id?' selected':'')+'>'+esc(x.title)+' ('+x.category+')</option>'}).join('');inp.onchange=function(){F[key]=this.value||null};w.appendChild(inp)}
  else if(type==='tagsel'){inp=document.createElement('select');var opts=[['','자동 (첫 분류 기준)'],['Photo','Photo'],['Video','Video'],['Branding','Branding'],['Branding · Photo','Branding · Photo'],['Photo · Video','Photo · Video'],['Branding · Video','Branding · Video'],['Branding · Photo · Video','Branding · Photo · Video']];
    if(F[key]&&!opts.some(function(o){return o[0]===F[key]}))opts.push([F[key],F[key]]);
    inp.innerHTML=opts.map(function(o){return '<option value="'+esc(o[0])+'"'+((F[key]||'')===o[0]?' selected':'')+'>'+esc(o[1])+'</option>'}).join('');
    inp.onchange=function(){F[key]=this.value||null};w.appendChild(inp)}
  else if(type==='sports'){
    var SPL=[['lacrosse','라크로스'],['basketball','농구'],['tabletennis','탁구'],['futsal','풋살'],['baseball','야구'],['football','축구'],['flagfootball','플래그풋볼'],['rugby','럭비'],['other','기타']];
    var sw=document.createElement('div');sw.style.cssText='display:flex;flex-wrap:wrap;gap:16px';
    SPL.forEach(function(c){var l=document.createElement('label');l.className='chk';l.style.margin='0';l.innerHTML='<input type="checkbox" '+((F[key]||[]).indexOf(c[0])>=0?'checked':'')+'><span>'+esc(c[1])+'</span>';
      l.firstChild.onchange=function(){var a=(F[key]||[]).filter(function(x){return x!==c[0]});if(this.checked)a.push(c[0]);F[key]=SPL.map(function(x){return x[0]}).filter(function(x){return a.indexOf(x)>=0})};sw.appendChild(l)});
    w.appendChild(sw);
  }
  else if(type==='cats'){
    var cs=Array.isArray(F[key])&&F[key].length?F[key]:(F[key]=[F.category||'photo']);
    var cw=document.createElement('div');cw.style.cssText='display:flex;flex-wrap:wrap;gap:16px';
    CAT.forEach(function(c){var l=document.createElement('label');l.className='chk';l.style.margin='0';l.innerHTML='<input type="checkbox" '+(cs.indexOf(c[0])>=0?'checked':'')+'><span>'+esc(c[1])+'</span>';
      l.firstChild.onchange=function(){var arr=CAT.map(function(x){return x[0]}).filter(function(x){return x===c[0]?l.firstChild.checked:F[key].indexOf(x)>=0});if(!arr.length){l.firstChild.checked=true;return}F[key]=arr};cw.appendChild(l)});
    w.appendChild(cw);
  }
  else if(type==='tags'){inp=document.createElement('input');inp.type='text';if(o.ph)inp.placeholder=o.ph;inp.value=(F[key]||[]).join(', ');inp.oninput=function(){F[key]=this.value.split(',').map(function(s){return s.trim().replace(/^#/,'')}).filter(Boolean)};w.appendChild(inp)}
  else if(type==='members'){
    var names=ctx.team.map(function(x){return x.name});(F[key]||[]).forEach(function(n){if(names.indexOf(n)<0)names.push(n)});
    var wrap=document.createElement('div');wrap.style.cssText='display:flex;flex-wrap:wrap;gap:16px';
    names.forEach(function(n){var l=document.createElement('label');l.className='chk';l.style.margin='0';l.innerHTML='<input type="checkbox" '+((F[key]||[]).indexOf(n)>=0?'checked':'')+'><span>'+esc(n)+'</span>';
      l.firstChild.onchange=function(){var a=(F[key]||[]).filter(function(x){return x!==n});if(this.checked)a.push(n);F[key]=a};wrap.appendChild(l)});
    w.appendChild(wrap);
  }
  else if(type==='social'){
    var so=F[key]&&typeof F[key]==='object'?F[key]:(F[key]={});
    [['instagram','Instagram','https://instagram.com/계정'],['youtube','YouTube','https://youtube.com/@채널'],['linkedin','LinkedIn','https://linkedin.com/in/계정'],['x','X (트위터)','https://x.com/계정'],['email','이메일','name@example.com']].forEach(function(n){
      var r=document.createElement('div');r.style.cssText='display:grid;grid-template-columns:110px 1fr;gap:10px;align-items:center;margin-bottom:8px';
      r.innerHTML='<span style="font-size:14px;font-weight:600">'+n[1]+'</span>';var i=document.createElement('input');i.type='text';i.placeholder=n[2];i.value=so[n[0]]||'';
      i.oninput=function(){var v=this.value.trim();if(v)so[n[0]]=v;else delete so[n[0]]};r.appendChild(i);w.appendChild(r)});
  }
  else if(type==='image')imageField(w,F,key);
  else if(type==='imagelist')imageList(w,F,key);
  else if(type==='videos')videoList(w,F,key);
  else if(type==='press')pressList(w,F,key);
  else if(type==='thumbframe')thumbFrame(w,F);
  if(o.help){var s=document.createElement('div');s.className='small';s.textContent=o.help;w.appendChild(s)}
  return w;
}
function thumbFrame(w,F){
  if(F.thumb_zoom==null||F.thumb_zoom<100)F.thumb_zoom=100;if(F.thumb_x==null)F.thumb_x=50;if(F.thumb_y==null)F.thumb_y=50;
  var box=document.createElement('div');w.appendChild(box);
  box.innerHTML='<div class="tfp" style="width:320px;max-width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:14px;background:var(--bg);border:1px solid var(--line)"><img alt="" style="display:block;width:100%;height:100%;object-fit:cover"></div>'
  +[['thumb_zoom','확대',100,300,'%'],['thumb_x','좌우 위치',0,100,''],['thumb_y','상하 위치',0,100,'']].map(function(r){return '<label style="display:flex;align-items:center;gap:10px;margin-top:10px;font-size:13px"><span style="width:64px">'+r[1]+'</span><input type="range" data-k="'+r[0]+'" min="'+r[2]+'" max="'+r[3]+'" value="'+F[r[0]]+'" style="flex:1;max-width:240px"><b data-v="'+r[0]+'" style="width:48px">'+F[r[0]]+r[4]+'</b></label>'}).join('')
  +'<button type="button" class="btn line sm" id="tfreset" style="margin-top:10px">원래대로</button>';
  var im=box.querySelector('img');
  function show(){var z=F.thumb_zoom/100,o=F.thumb_x+'% '+F.thumb_y+'%';if(F.thumbnail_url)im.src=srcUrl(F.thumbnail_url);im.style.objectPosition=o;im.style.transformOrigin=o;im.style.transform='scale('+z+')';
    [].forEach.call(box.querySelectorAll('input[data-k]'),function(el){el.value=F[el.getAttribute('data-k')];box.querySelector('[data-v="'+el.getAttribute('data-k')+'"]').textContent=F[el.getAttribute('data-k')]+(el.getAttribute('data-k')==='thumb_zoom'?'%':'')})}
  [].forEach.call(box.querySelectorAll('input[data-k]'),function(el){el.oninput=function(){F[el.getAttribute('data-k')]=parseInt(el.value,10);show()}});
  box.querySelector('#tfreset').onclick=function(){F.thumb_zoom=100;F.thumb_x=50;F.thumb_y=50;show()};
  box.onmouseenter=show;show();
}
function pick(multi,cb){var i=document.createElement('input');i.type='file';i.accept='image/png,image/jpeg,image/webp';i.multiple=!!multi;i.onchange=function(){cb([].slice.call(i.files))};i.click()}
function imageField(w,F,key){
  var box=document.createElement('div');box.className='imgbox';w.appendChild(box);
  function draw(){
    box.innerHTML=(F[key]?'<img src="'+esc(srcUrl(F[key]))+'" alt="">':'<div class="noimg">이미지 없음</div>')+'<div><button type="button" class="btn line sm" id="up_'+key+'">'+(F[key]?'이미지 교체':'이미지 올리기')+'</button>'+(F[key]?' <button type="button" class="btn danger sm" id="rm_'+key+'">삭제</button>':'')+'<div class="small" id="st_'+key+'"></div></div>';
    $('#up_'+key,box).onclick=function(){pick(false,function(fs){if(!fs[0])return;var st=$('#st_'+key,box);st.textContent='업로드 중…';
      upload(fs[0],key.indexOf('logo')>=0?'logos':key.indexOf('avatar')>=0||key.indexOf('photo')>=0?'team':'works').then(function(u){F[key]=u;draw()}).catch(function(e){st.textContent=e.message;toast(e.message,1)})})};
    var r=$('#rm_'+key,box);if(r)r.onclick=function(){F[key]=null;draw()};
  }
  draw();
}
function imageList(w,F,key){
  var box=document.createElement('div');w.appendChild(box);F[key]=F[key]||[];
  function draw(){
    var a=F[key];
    box.innerHTML='<div class="imglist">'+a.map(function(u,i){return '<div class="it" draggable="true" data-i="'+i+'"><img src="'+esc(srcUrl(u))+'" alt=""><button type="button" class="x" data-i="'+i+'" data-a="rm">×</button><div class="mv"><button type="button" data-i="'+i+'" data-a="l">←</button><button type="button" data-i="'+i+'" data-a="r">→</button></div></div>'}).join('')+'</div><div style="margin-top:12px"><button type="button" class="btn line sm" id="addimgs">+ 이미지 추가 (여러 장 선택 가능)</button><span class="small" id="stl" style="margin-left:10px"></span></div>';
    [].forEach.call(box.querySelectorAll('[data-a]'),function(b){b.onclick=function(){var i=+b.getAttribute('data-i'),t=b.getAttribute('data-a');
      if(t==='rm')a.splice(i,1);else if(t==='l'&&i>0){var x=a[i];a[i]=a[i-1];a[i-1]=x}else if(t==='r'&&i<a.length-1){var y=a[i];a[i]=a[i+1];a[i+1]=y}draw()}});
    var dfrom=null;[].forEach.call(box.querySelectorAll('.it'),function(el){
      el.ondragstart=function(e){dfrom=+el.getAttribute('data-i');el.classList.add('dragging');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain','i')}catch(x){}};
      el.ondragend=function(){el.classList.remove('dragging')};
      el.ondragover=function(e){if(dfrom===null)return;e.preventDefault();el.classList.add('over')};
      el.ondragleave=function(){el.classList.remove('over')};
      el.ondrop=function(e){e.preventDefault();var to=+el.getAttribute('data-i');if(dfrom===null||dfrom===to){dfrom=null;return}var m=a.splice(dfrom,1)[0];a.splice(to,0,m);dfrom=null;draw()}});
    $('#addimgs',box).onclick=function(){pick(true,function(fs){var st=$('#stl',box),n=0;st.textContent='업로드 중… (0/'+fs.length+')';
      fs.reduce(function(p,f){return p.then(function(){return upload(f,'works').then(function(u){a.push(u);n++;st.textContent='업로드 중… ('+n+'/'+fs.length+')'})})},Promise.resolve()).then(draw).catch(function(e){st.textContent=e.message;toast(e.message,1);draw()})})};
  }
  draw();
}
function isFile(u){return /\.(mp4|mov|webm|m4v)(\?|$)/i.test(String(u||''))}
function pressList(w,F,key){
  var box=document.createElement('div');w.appendChild(box);F[key]=Array.isArray(F[key])?F[key]:[];
  function draw(){
    var a=F[key];
    box.innerHTML=a.map(function(p,i){var ok=p.fetched_url&&p.fetched_url===p.url;
      return '<div class="vrow"><input type="text" placeholder="기사·보도자료 주소 (https://…)" value="'+esc(p.url||'')+'" data-i="'+i+'"><button type="button" class="btn danger sm" data-i="'+i+'">삭제</button></div>'
      +'<div class="pv">'+(ok&&p.image?'<img src="'+esc(p.image)+'" alt="">':'')+'<span>'+(ok?esc(p.title||p.url):(p.url?'저장하면 제목·이미지를 자동으로 불러옵니다':'주소를 입력하세요'))+'</span></div>'}).join('')
      +'<button type="button" class="btn line sm" data-add="1">+ 링크 추가</button>';
    [].forEach.call(box.querySelectorAll('input[data-i]'),function(el){el.oninput=function(){var o=a[+el.getAttribute('data-i')];o.url=el.value.trim()}});
    [].forEach.call(box.querySelectorAll('button[data-i]'),function(b){b.onclick=function(){a.splice(+b.getAttribute('data-i'),1);draw()}});
    box.querySelector('[data-add]').onclick=function(){a.push({url:''});draw()};
  }
  draw();
}
function videoList(w,F,key){
  var box=document.createElement('div');w.appendChild(box);F[key]=Array.isArray(F[key])?F[key]:[];
  function draw(){
    var a=F[key];
    box.innerHTML=a.map(function(v,i){var id=ytId(v.url),p=v.poster||(id?'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg':'');
      return '<div class="vrow"><input type="text" placeholder="유튜브 또는 인스타그램 게시물 링크 (https://www.instagram.com/p/…) 또는 아래 ‘영상 파일 올리기’" value="'+esc(v.url)+'" data-i="'+i+'" data-f="url"><input type="text" placeholder="이름 (예: 대구)" value="'+esc(v.label||'')+'" data-i="'+i+'" data-f="label"><button type="button" class="btn danger sm" data-i="'+i+'" data-a="rm">삭제</button>'
      +'<div class="pv">'+(p?'<img src="'+esc(/^https?:/.test(p)?p:'../'+p)+'" alt="">':'')+'<span>'+(v.poster?'직접 올린 썸네일 사용 중':(id?'유튜브 썸네일 자동 사용':isFile(v.url)?'직접 올린 영상 (썸네일은 아래에서 올리면 표시됩니다)':'링크를 입력하면 썸네일이 표시됩니다'))+'</span><button type="button" class="btn line sm" data-i="'+i+'" data-a="poster">썸네일 직접 올리기</button><button type="button" class="btn line sm" data-i="'+i+'" data-a="vfile">영상 파일 올리기</button>'+(v.poster?'<button type="button" class="btn line sm" data-i="'+i+'" data-a="noposter">자동으로 되돌리기</button>':'')+'</div></div>'}).join('')+'<button type="button" class="btn line sm" id="addv">+ 영상 링크 추가</button>';
    [].forEach.call(box.querySelectorAll('input[data-f]'),function(el){el.oninput=function(){a[+el.getAttribute('data-i')][el.getAttribute('data-f')]=el.value};
      if(el.getAttribute('data-f')==='url')el.onchange=draw});
    [].forEach.call(box.querySelectorAll('button[data-a]'),function(b){b.onclick=function(){var i=+b.getAttribute('data-i'),t=b.getAttribute('data-a');
      if(t==='rm'){a.splice(i,1);draw()}else if(t==='noposter'){delete a[i].poster;draw()}
      else if(t==='vfile'){var vi=document.createElement('input');vi.type='file';vi.accept='video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm,.m4v';vi.onchange=function(){var f=vi.files[0];if(!f)return;toast('영상 업로드 중… 잠시만 기다려 주세요');uploadVideo(f).then(function(u){a[i].url=u;if(!a[i].label)a[i].label='';draw();toast('영상을 올렸습니다. 저장을 눌러 주세요')}).catch(function(e){toast(e.message,1)})};vi.click()}
      else pick(false,function(fs){if(!fs[0])return;upload(fs[0],'works').then(function(u){a[i].poster=u;draw()}).catch(function(e){toast(e.message,1)})})}});
    $('#addv',box).onclick=function(){a.push({url:'',label:''});draw()};
  }
  draw();
}



/* ---------- 기존 이미지 일괄 최적화 (Supabase Cached Egress 절약) ---------- */
/* works/ 폴더의 이미지를 내려받아 shrink()로 줄이고, 같은 경로에 덮어씁니다(주소 변경 없음). 캐시 헤더도 1년으로 다시 저장합니다.
   이미 처리된 파일(cacheControl=max-age=31536000)은 건너뛰므로 중간에 멈춰도 다시 누르면 이어서 진행됩니다. */
function optimizeSection(){
  var LONG='max-age=31536000',box=document.createElement('div');box.className='sec';
  box.innerHTML='<h3>이미지 최적화</h3><p class="sub">이미 올라간 사진·썸네일을 긴 변 1920px, JPEG 품질 82%로 줄여 같은 주소에 덮어씁니다. 사이트 전송량(Supabase Cached Egress)이 크게 줄어듭니다. 원본은 복구할 수 없으니 원본 파일을 따로 보관해 주세요. 중간에 멈춰도 다시 누르면 이어서 진행됩니다.</p>'
    +'<button class="btn line" id="optGo">기존 이미지 줄이기</button><div class="sub" id="optSt" style="margin-top:12px"></div>';
  var btn=box.querySelector('#optGo'),st=box.querySelector('#optSt'),running=false;
  btn.onclick=function(){
    if(running)return;
    if(!confirm('works 폴더의 이미지를 줄여서 덮어씁니다. 되돌릴 수 없습니다. 진행할까요?'))return;
    running=true;btn.disabled=true;st.textContent='파일 목록을 불러오는 중…';
    api('POST','/storage/v1/object/list/'+BUCKET,{prefix:'works',limit:1000,offset:0,sortBy:{column:'name',order:'asc'}}).then(function(list){
      var todo=(list||[]).filter(function(o){return o&&o.name&&o.metadata&&/^image\//.test(o.metadata.mimetype||'')&&String(o.metadata.cacheControl||'').indexOf('31536000')<0});
      var total=todo.length,done=0,failed=0,before=0,after=0,i=0;
      if(!total){st.textContent='처리할 이미지가 없습니다. 모두 최적화되어 있습니다.';running=false;btn.disabled=false;return}
      function show(){st.textContent='처리 중 ('+done+'/'+total+') · 실패 '+failed+' · '+(before/1048576).toFixed(1)+'MB → '+(after/1048576).toFixed(1)+'MB'}
      function one(o){
        var path='works/'+o.name;
        return fetch(C.url+'/storage/v1/object/public/'+BUCKET+'/'+path,{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.blob()}).then(function(blob){
          before+=blob.size;
          return shrink(blob).then(function(out){
            after+=out.size;
            return api('POST','/storage/v1/object/'+BUCKET+'/'+path,out,{'Content-Type':out.type||o.metadata.mimetype,'x-upsert':'true','cache-control':LONG});
          });
        }).then(function(){done++}).catch(function(){failed++;done++}).then(show);
      }
      function worker(){if(i>=total)return Promise.resolve();return one(todo[i++]).then(worker)}
      show();
      return Promise.all([worker(),worker(),worker()]).then(function(){
        st.textContent='완료: '+(total-failed)+'개 처리, 실패 '+failed+'개 · '+(before/1048576).toFixed(1)+'MB → '+(after/1048576).toFixed(1)+'MB (약 '+Math.max(0,Math.round((before-after)/1048576))+'MB 절약)'+(failed?' · 실패한 파일은 다시 누르면 재시도합니다.':'');
        toast('이미지 최적화가 끝났습니다.');
      });
    }).catch(function(e){st.textContent='오류: '+e.message;toast(e.message,1)}).then(function(){running=false;btn.disabled=false});
  };
  return box;
}

/* ---------- 메인(홈) ---------- */
var HOME=[['home_lead','첫 화면 제목 앞부분','text','로고 앞에 붙는 글자 (예: we)'],['home_tail','첫 화면 제목 뒷부분','text','로고 뒤에 붙는 글자 (예: your moment)'],['home_text','첫 화면 소개 문구','textarea','줄바꿈은 그대로 반영됩니다.'],['home_btn1','첫 번째 버튼 글자','text'],['home_btn2','두 번째 버튼 글자','text']];
function drawHome(){
  var request=navigation;
  return Promise.all([rest('GET','site_settings','select=*'),rest('GET','works','select=id,title,tag,category,thumbnail_url,featured,sort_order,created_at&published=eq.true&order=category.asc,sort_order.asc,created_at.asc')]).then(function(r){
    if(request!==navigation)return;
    var cur={};r[0].forEach(function(x){cur[x.key]=x.value});
    var all=r[1],byId={};all.forEach(function(w){byId[w.id]=w});
    var ids=cur.home_featured!=null&&cur.home_featured!==''?String(cur.home_featured).split(',').filter(function(i){return byId[i]}):all.filter(function(w){return w.featured}).slice(0,4).map(function(w){return w.id});
    var orig=JSON.parse(JSON.stringify(byId)),MAX=6;
    $('#main').innerHTML='<div class="bar"><h2>메인</h2><button class="btn" id="saveH">저장</button></div><p class="hint">홈 화면의 문구와 Recent Works(대표 작업물)를 관리합니다. 비워 두면 기본 문구가 표시됩니다.</p>'
      +'<div class="sec"><h3>첫 화면 문구</h3><div id="hf"></div></div>'
      +'<div class="sec"><h3>Recent Works</h3><p class="sub">홈에 보여줄 작업물을 고르고 순서·썸네일·제목을 바꿉니다. 최대 '+MAX+'개.</p><div id="hw"></div><div class="addrow"><select id="hsel"></select><button class="btn line" id="hadd">+ 작업물 추가</button></div></div><div class="err" id="herr"></div>';
    var hf=$('#hf');
    $('#main').appendChild(optimizeSection());
    HOME.forEach(function(s){hf.appendChild(field([s[0],s[1],s[2],{rows:3,help:s[3]}],cur,{}))});
    var wt=field(['home_works_title','Recent Works 섹션 제목','text',{ph:'Recent Works'}],cur,{});$('#hw').parentNode.insertBefore(wt,$('#hw'));
    function drawW(){
      $('#hw').innerHTML='';
      if(!ids.length)$('#hw').innerHTML='<div class="empty" style="margin-top:14px;padding:32px">홈에 노출 중인 작업물이 없습니다. 아래에서 추가해 주세요.</div>';
      ids.forEach(function(id,i){
        var w=byId[id],c=document.createElement('div');c.className='hw';
        var th=document.createElement('div');th.className='th';var im=document.createElement('div');th.appendChild(im);imageField(im,w,'thumbnail_url');
        var mid=document.createElement('div');mid.className='mid';mid.appendChild(field(['title','프로젝트명','text'],w,{}));mid.appendChild(field(['tag','목록 표기 (예: Photo, Branding · Photo)','text'],w,{}));
        var mv=document.createElement('div');mv.className='mv';
        mv.innerHTML='<button class="btn line sm" data-a="up"'+(i===0?' disabled':'')+'>↑</button><button class="btn line sm" data-a="dn"'+(i===ids.length-1?' disabled':'')+'>↓</button><button class="btn danger sm" data-a="rm">빼기</button>';
        [].forEach.call(mv.querySelectorAll('button'),function(b){b.onclick=function(){var t=b.getAttribute('data-a');
          if(t==='rm')ids.splice(i,1);else{var j=i+(t==='up'?-1:1),x=ids[i];ids[i]=ids[j];ids[j]=x}drawW();drawSel()}});
        c.appendChild(th);c.appendChild(mid);c.appendChild(mv);$('#hw').appendChild(c);
      });
    }
    function drawSel(){
      var rest_=all.filter(function(w){return ids.indexOf(w.id)<0});
      $('#hsel').innerHTML=rest_.length?rest_.map(function(w){return '<option value="'+w.id+'">'+esc(w.title)+' ('+w.category+')</option>'}).join(''):'<option value="">추가할 작업물이 없습니다</option>';
    }
    $('#hadd').onclick=function(){var v=$('#hsel').value;if(!v)return;if(ids.length>=MAX){toast('최대 '+MAX+'개까지 노출할 수 있습니다.',1);return}ids.push(v);drawW();drawSel()};
    drawW();drawSel();
    $('#saveH').onclick=function(){
      var b=this;b.disabled=true;$('#herr').textContent='';
      var keys=HOME.map(function(s){return s[0]}).concat(['home_works_title']);
      var body=keys.map(function(k){return{key:k,value:cur[k]||''}});body.push({key:'home_featured',value:ids.join(',')});
      var jobs=[rest('POST','site_settings','on_conflict=key',body,{Prefer:'resolution=merge-duplicates,return=minimal'})];
      ids.forEach(function(id){var w=byId[id],o=orig[id];
        if(w.title!==o.title||(w.tag||'')!==(o.tag||'')||(w.thumbnail_url||null)!==(o.thumbnail_url||null))jobs.push(rest('PATCH','works','id=eq.'+id,{title:w.title,tag:w.tag||null,thumbnail_url:w.thumbnail_url||null},{Prefer:'return=minimal'}))});
      Promise.all(jobs).then(function(){toast('저장했습니다. 사이트에 바로 반영됩니다.');b.disabled=false;ids.forEach(function(id){orig[id]=JSON.parse(JSON.stringify(byId[id]))})}).catch(function(e){$('#herr').textContent=e.message;b.disabled=false});
    };
  });
}

/* ---------- Careers 문구 ---------- */
function drawSettings(){
  var request=navigation;
  return rest('GET','site_settings','select=*').then(function(rows){
    if(request!==navigation)return;
    var cur={};rows.forEach(function(r){cur[r.key]=r.value});
    $('#main').innerHTML='<div class="bar"><h2>Careers 문구</h2><button class="btn" id="saveS">저장</button></div><p class="hint">Careers 페이지에 보이는 문구입니다. 줄바꿈은 그대로 반영됩니다.</p><div class="card" style="max-width:none;padding:28px" id="sf"></div><div class="err" id="serr"></div>';
    var box=$('#sf');
    SETTINGS.forEach(function(s){box.appendChild(field([s[0],s[1],s[2],{rows:3,help:s[3]}],cur,{}))});
    $('#saveS').onclick=function(){var b=this;b.disabled=true;
      var body=SETTINGS.map(function(s){return{key:s[0],value:cur[s[0]]||''}});
      rest('POST','site_settings','on_conflict=key',body,{Prefer:'resolution=merge-duplicates,return=minimal'}).then(function(){toast('저장했습니다. 사이트에 바로 반영됩니다.');b.disabled=false}).catch(function(e){$('#serr').textContent=e.message;b.disabled=false});
    };
  });
}

/* ---------- 시작 ---------- */
$('#loginForm').onsubmit=function(e){
  e.preventDefault();var b=$('#loginBtn');b.disabled=true;b.textContent='확인 중…';$('#loginErr').textContent='';
  auth('token?grant_type=password',{email:$('#em').value.trim(),password:$('#pw').value}).then(function(j){saveSession(j);$('#pw').value='';
    return rest('GET','admins','select=email').then(function(r){if(!r.length){logout();throw new Error('관리자 권한이 없는 계정입니다.')}show(true)})
  }).catch(function(er){$('#loginErr').textContent=/Invalid login/i.test(er.message)?'이메일 또는 비밀번호가 올바르지 않습니다.':er.message}).then(function(){b.disabled=false;b.textContent='로그인'});
};
$('#logout').onclick=function(e){e.preventDefault();logout()};
if(S)token().then(function(){show(true)}).catch(function(){show(false)});else show(false);
})();
