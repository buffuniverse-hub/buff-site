/* WHAT WE DO / SPORTS 옆 토글 → 팝업 */
(function(){
  var en=document.documentElement.lang==='en';
  var LG='<img class=\"lg\" src=\"/assets/a87a0a50cb72c77fedb5b0091e922cf3.png\" alt=\"BUFF\">';
  var SV=en?{
    t:'What BUFF does',th:'What '+LG+' does',
    lead:'BUFF is a sports marketing agency. We plan what a tournament, team, athlete or brand wants to tell its fans, and deliver it through photo, video and branding.',
    items:[
      ['Photo','Match & event photography','From the deciding play to the bench and the stands, we capture the story of a tournament, team or athlete in a single frame.'],
      ['Video','Match & highlight film','Match films, highlights and event sketches, produced in-house from planning to final edit.'],
      ['Broadcasting','Live match broadcast','Live broadcast of tournament and league matches, run on site from camera setup and graphics to the live feed.'],
      ['Branding','Tournament & team identity','Logos, visual identities and brand guidelines for tournaments, teams and leagues.'],
      ['Design','Graphic & content design','Posters, social cards, broadcast graphics and other visuals that give a tournament or team a consistent look.'],
      ['YouTube Content','YouTube channel & series production','From channel planning to shooting, editing and series operation, content fans keep coming back to.'],
      ['Social Content','Social content planning & operations','Before, during and after the match, we plan and run social content that keeps you close to your fans.'],
      ['Consulting','Sports marketing consulting','We design what a tournament, team or brand should say to its fans, starting from strategy.']
    ]
  }:{
    t:'BUFF가 하는 일',th:LG+'가 하는 일',
    lead:'BUFF는 스포츠 전문 마케팅 에이전시입니다. 대회·팀·선수·브랜드가 팬에게 전할 메시지를 기획하고, 사진·영상·브랜딩으로 풀어냅니다.',
    items:[
      ['Photo','경기·현장 사진','승부를 가른 순간부터 벤치와 관중석의 표정까지, 대회·팀·선수의 이야기를 한 장에 담습니다.'],
      ['Video','경기·하이라이트 영상','경기 영상과 하이라이트, 현장 스케치 영상을 기획부터 최종 편집까지 직접 제작합니다.'],
      ['Broadcasting','경기 라이브 중계','대회와 리그 경기를 실시간으로 중계합니다. 카메라 구성부터 중계 그래픽, 송출까지 현장에서 운영합니다.'],
      ['Branding','대회·팀 브랜딩','대회와 팀, 리그의 로고와 비주얼 아이덴티티, 브랜드 가이드를 설계합니다.'],
      ['Design','그래픽·콘텐츠 디자인','포스터, SNS 카드, 중계 그래픽 등 대회와 팀이 일관된 모습으로 보이도록 시각 자료를 디자인합니다.'],
      ['YouTube Content','유튜브 콘텐츠 제작','채널 기획부터 촬영·편집·시리즈 운영까지, 팬이 계속 찾아보는 콘텐츠를 만듭니다.'],
      ['Social Content','SNS 콘텐츠 기획·운영','경기 전·중·후의 SNS 콘텐츠를 기획하고 운영해 팬과의 접점을 이어갑니다.'],
      ['Consulting','스포츠 마케팅 컨설팅','대회·팀·브랜드가 팬에게 무엇을 전할지, 전략 단계부터 함께 설계합니다.']
    ]
  };
  var SP=en?{
    t:'Sports BUFF covers',th:'Sports '+LG+' covers',
    lead:'A sport we have never covered or a league we have never heard of is no problem. Once we learn the rules and the language of the field, its best moments always come into view.',
    sports:true,
    items:[['Lacrosse',''],['Table Tennis',''],['Futsal',''],['Football',''],['American Football',''],['Basketball',''],['Baseball',''],['Volleyball',''],['Flag Football',''],['Rugby','']]
  }:{
    t:'BUFF가 담는 종목',th:LG+'가 담는 종목',
    lead:'처음 보는 종목도, 이름이 낯선 리그도 두렵지 않습니다. 룰을 익히고 현장의 언어를 이해하면, 그 종목의 가장 좋은 장면은 반드시 보입니다.',
    sports:true,
    items:[['Lacrosse','라크로스'],['Table Tennis','탁구'],['Futsal','풋살'],['Football','축구'],['American Football','미식축구'],['Basketball','농구'],['Baseball','야구'],['Volleyball','배구'],['Flag Football','플래그풋볼'],['Rugby','럭비']]
  };
  var CLOSE=en?'Close':'닫기',D={services:SV,sports:SP};
  var RD=en?{
    rd0:{t:'AI Sentiment Analysis',th:'AI Sentiment Analysis',lead:'We gather fan reactions from news, communities and YouTube comments with AI, and turn their voice into the basis of our plans.',cols:3,items:[
      ['Why we build it','','After a tournament or campaign, finding and reading every fan reaction takes a long time, and each person reads it differently.'],
      ['What it does','','Collects news, community posts, blogs and YouTube comments in one place\nClassifies the direction of reactions and the reasons behind them\nSurfaces recurring keywords and issues\nSummarizes the result as a report'],
      ['Where we use it','','Reaction analysis for tournaments, ads and campaigns, sponsor reporting, and setting the direction of the next plan.']]},
    rd1:{t:'AI Player Detection',th:'AI Player Detection',lead:'AI detects and tracks players in game photos and video, so we can find the scenes we need fast.',cols:3,items:[
      ['Why we build it','','Finding a specific player or moment in thousands of photos and long match footage takes more time than almost anything else.'],
      ['What it does','','Detects players in match photos and video\nFollows a player as they move\nFinds the scenes we need quickly\nOrganizes results for highlight production'],
      ['Where we use it','','Highlight films, vertical-format edits, and sorting photos and footage by player.']]},
    rd2:{t:'AI Photo Curation',th:'AI Photo Curation',lead:'We automate photo selection and cropping, framing around the subject for faster, consistent results.',cols:3,items:[
      ['Why we build it','','One match produces thousands of shots. Selecting and cropping them takes a day or more, and framing changes from person to person.'],
      ['What it does','','Automatically filters out blurry or near-duplicate shots\nCrops around the subject for consistent framing\nExports in the ratios you need, such as 16:9 and 4:5\nWorks across sports such as lacrosse, football and basketball'],
      ['Where we use it','','Official photo delivery for tournaments, social media images, and shorter turnaround on high-volume shoots.']]}
  }:{
    rd0:{t:'AI 여론 분석',th:'AI 여론 분석',lead:'기사, 커뮤니티, 유튜브 댓글 속 반응을 AI로 모아 분석해, 팬들의 목소리를 기획의 근거로 씁니다.',cols:3,items:[
      ['왜 만들었나요?','','대회나 캠페인이 끝난 뒤 팬 반응을 일일이 찾아 읽는 데는 시간이 많이 들고, 사람마다 해석도 달라집니다.'],
      ['무엇을 하나요?','','기사, 커뮤니티, 블로그, 유튜브 댓글을 한곳에 모아 수집\n반응의 방향과 그 이유를 분류\n자주 나오는 키워드와 쟁점 정리\n결과를 보고서로 정리'],
      ['어디에 쓰이나요?','','대회·광고·캠페인 반응 분석, 스폰서 보고, 다음 기획의 방향 설정에 활용합니다.']]},
    rd1:{t:'선수 자동 인식',th:'선수 자동 인식',lead:'경기 사진과 영상 속 선수를 AI가 자동으로 인식하고 따라가며, 필요한 장면을 빠르게 찾아냅니다.',cols:3,items:[
      ['왜 만들었나요?','','수천 장의 사진과 긴 경기 영상에서 특정 선수나 장면을 찾는 일이 가장 많은 시간을 차지합니다.'],
      ['무엇을 하나요?','','경기 사진과 영상에서 선수를 자동으로 인식\n움직이는 선수를 따라가며 추적\n필요한 장면을 빠르게 검색\n하이라이트 제작에 바로 쓸 수 있게 정리'],
      ['어디에 쓰이나요?','','하이라이트 영상 제작, 세로 영상 변환, 선수별 사진·영상 정리에 활용합니다.']]},
    rd2:{t:'AI 이미지 솔루션',th:'AI 이미지 솔루션',lead:'경기 사진의 셀렉과 크롭을 자동화합니다. 피사체를 중심으로 구도를 잡아, 더 빠르게 일관된 결과물을 전달합니다.',cols:3,items:[
      ['왜 만들었나요?','','한 경기에서 수천 장을 촬영하다 보니 셀렉과 크롭에만 하루 이상 걸리고, 사람에 따라 구도도 달라집니다.'],
      ['무엇을 하나요?','','흔들리거나 비슷한 사진을 걸러내는 자동 셀렉\n피사체를 중심으로 구도를 잡는 자동 크롭\n16:9, 4:5 등 용도별 비율로 일괄 출력\n라크로스, 축구, 농구 등 종목에 관계없이 적용'],
      ['어디에 쓰이나요?','','대회 공식 사진 납품, SNS 업로드용 이미지 제작, 대량 촬영 건의 납품 단축에 활용합니다.']]}
  };
  for(var k in RD)D[k]=RD[k];

  var css='.wwd-btn{font:inherit;color:#1D1D1F;background:#fff;border:1px solid #D2D2D7;border-radius:50%;width:28px;height:28px;padding:0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;transition:background .2s,border-color .2s,color .2s}'
  +'.wwd-btn:hover,.wwd-btn:focus-visible{background:#1D1D1F;border-color:#1D1D1F;color:#fff;outline:none}.wwd-btn svg{display:block;transition:transform .25s}.wwd-btn:hover svg{transform:rotate(90deg)}'
  +'#wwd{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.55);opacity:0;transition:opacity .22s;overscroll-behavior:contain}#wwd.on{opacity:1}'
  +'#wwd .p{box-sizing:border-box;position:relative;width:min(1080px,100%);max-height:calc(100vh - 40px);overflow:auto;background:#fff;color:#1D1D1F;border-radius:24px;padding:44px 44px 40px;transform:translateY(14px) scale(.98);transition:transform .25s ease;box-shadow:0 24px 70px rgba(0,0,0,.35)}#wwd.on .p{transform:none}'
  +'#wwd .x{position:absolute;top:16px;right:16px;width:38px;height:38px;border-radius:50%;border:0;background:#F5F5F7;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#1D1D1F;transition:background .2s}#wwd .x:hover{background:#E8E8ED}'
  +'#wwd h2 .lg{height:.8em;width:auto;vertical-align:baseline;transform:translateY(.02em);display:inline-block}#wwd h2{margin:0;font-size:clamp(26px,4vw,40px);font-weight:700;letter-spacing:-.02em;line-height:1.2}#wwd .lead{margin:14px 0 0;font-size:17px;line-height:1.75;color:#6E6E73;word-break:keep-all;text-wrap:balance;max-width:680px}'
  +'#wwd .g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:30px}@media(max-width:1000px){#wwd .g{grid-template-columns:repeat(2,minmax(0,1fr))}}#wwd .c{background:#111;color:#fff;border-radius:18px;padding:20px 20px 22px;display:flex;flex-direction:column;gap:6px}'
  +'#wwd .n{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;letter-spacing:.16em;color:rgba(255,255,255,.6)}#wwd .n:before{content:"";width:8px;height:8px;border-radius:50%;background:#E5533F}'
  +'#wwd .c b{font-size:22px;font-weight:700;letter-spacing:-.03em;line-height:1.2;margin-top:4px}#wwd .c small{font-size:14px;font-weight:600;color:rgba(255,255,255,.62)}#wwd .c p{margin:8px 0 0;font-size:13px;line-height:1.7;color:rgba(255,255,255,.88);word-break:keep-all;overflow-wrap:break-word;text-wrap:balance}'
  +'#wwd .g.r3{grid-template-columns:repeat(3,minmax(0,1fr))}#wwd .c p{white-space:normal}#wwd .c p .ln{display:block}#wwd .c p .ln+.ln{margin-top:8px}@media(max-width:1000px){#wwd .g.r3{grid-template-columns:1fr}}#wwd .g.sp{grid-template-columns:repeat(5,minmax(0,1fr))}#wwd .g.sp .c{min-height:0}#wwd .g.sp .c b{font-size:20px}@media(max-width:1000px){#wwd .g.sp{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:640px){#wwd .g.sp{grid-template-columns:repeat(2,minmax(0,1fr))}#wwd .g.sp .c{min-height:0;padding:16px}#wwd{padding:12px;align-items:flex-end}#wwd .p{padding:30px 20px 24px;border-radius:22px;max-height:calc(100vh - 24px)}#wwd .g{grid-template-columns:1fr}#wwd .lead{font-size:15px}}';
  var st=document.createElement('style');st.id='wwd-css';st.textContent=css;document.head.appendChild(st);
  var box=null,last=null;
  function esc(s){return String(s).replace(/·/g,'\u2060·\u2060').replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function close(){if(!box)return;var b=box;box=null;b.classList.remove('on');document.removeEventListener('keydown',key);setTimeout(function(){b.remove()},230);if(last)try{last.focus()}catch(e){}}
  function key(e){if(e.key==='Escape')close()}
  function open(btn){
    var d=D[btn.getAttribute('data-wwd')||'services'];if(box||!d)return;last=btn;
    box=document.createElement('div');box.id='wwd';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',d.t);
    box.innerHTML='<div class="p"><button type="button" class="x" aria-label="'+CLOSE+'"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M1.5 1.5l11 11M12.5 1.5l-11 11"/></svg></button><h2>'+d.th+'</h2><p class="lead">'+esc(d.lead)+'</p><div class="g'+(d.sports?' sp':'')+(d.cols===3?' r3':'')+'">'+
      d.items.map(function(it,i){return '<div class="c"><span class="n">'+(i<9?'0':'')+(i+1)+'</span><b>'+esc(it[0])+'</b>'+(it[1]?'<small>'+esc(it[1])+'</small>':'')+(it[2]?'<p>'+it[2].split('\n').map(function(l){return '<span class="ln">'+esc(l)+'</span>'}).join('')+'</p>':'')+'</div>'}).join('')+'</div></div>';
    box.addEventListener('click',function(e){if(e.target===box||e.target.closest('.x'))close()});
    document.body.appendChild(box);document.addEventListener('keydown',key);
    requestAnimationFrame(function(){requestAnimationFrame(function(){if(box){box.classList.add('on');var x=box.querySelector('.x');x&&x.focus({preventScroll:true})}})});
  }
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.wwd-btn,.rd .card[data-wwd]');if(b){e.preventDefault();open(b)}});
  document.addEventListener('keydown',function(e){if(e.key!=='Enter'&&e.key!==' ')return;var b=e.target.closest&&e.target.closest('.rd .card[data-wwd]');if(b&&e.target===b){e.preventDefault();open(b)}});
})();
