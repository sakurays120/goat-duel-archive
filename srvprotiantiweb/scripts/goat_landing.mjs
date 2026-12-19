/**
 * Critical, dependency-free GOAT landing shell.
 *
 * It is injected into index.html for GOAT builds only. Everything needed to
 * paint and click the home page is inlined here: no React, no antd, no fonts,
 * no card database and no image request. The full client replaces it after
 * the browser has painted the first frame.
 */

export const GOAT_LANDING_FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23166b65'/%3E%3Ctext x='32' y='45' font-family='system-ui,sans-serif' font-size='38' font-weight='700' text-anchor='middle' fill='%23fff8e8'%3EG%3C/text%3E%3C/svg%3E";

export function goatLandingMarkup() {
  return `<div id="goat-landing" data-lang="cn">
  <header class="gl-nav">
    <a class="gl-brand" href="#/" data-goat-route="">GOAT YGOPRO</a>
    <button class="gl-link" type="button" data-goat-route="match" data-gl="connect">联机</button>
    <button class="gl-link" type="button" data-goat-route="build" data-gl="decks">卡组</button>
    <span class="gl-spacer"></span>
    <select id="gl-lang" class="gl-lang" aria-label="界面语言" data-gl-aria="language">
      <option value="cn">简体中文</option>
      <option value="en">English</option>
      <option value="ja">日本語</option>
      <option value="ko">한국어</option>
    </select>
    <button class="gl-gear" type="button" data-goat-settings aria-label="设置" data-gl-aria="settings">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Zm7.4-3.2c0-.5-.05-1-.14-1.47l1.85-1.3-1.9-3.29-2.13.86a7.4 7.4 0 0 0-2.54-1.47L14.2 3h-4.4l-.34 2.33A7.4 7.4 0 0 0 6.92 6.8l-2.13-.86-1.9 3.29 1.85 1.3a7.8 7.8 0 0 0 0 2.94l-1.85 1.3 1.9 3.29 2.13-.86a7.4 7.4 0 0 0 2.54 1.47L9.8 21h4.4l.34-2.33a7.4 7.4 0 0 0 2.54-1.47l2.13.86 1.9-3.29-1.85-1.3c.09-.47.14-.97.14-1.47Z"/></svg>
    </button>
  </header>
  <div class="gl-scroll">
    <main class="gl-main">
      <section class="gl-hero">
        <div class="gl-fan" aria-hidden="true"><i></i><i></i><i></i></div>
        <h1 data-gl="title">GOAT 网页决斗</h1>
        <p class="gl-subtitle" data-gl="subtitle">2005 年 4 月禁限表 · MR1 · BO3 · 卡片资料暂为中文</p>
        <div class="gl-actions">
          <button class="gl-btn gl-btn-primary" type="button" data-goat-route="match" data-gl="start">进入联机</button>
          <button class="gl-btn" type="button" data-goat-route="build" data-gl="edit">编辑卡组</button>
        </div>
        <p id="gl-status" class="gl-status" role="status" aria-live="polite" hidden><span class="gl-spinner" aria-hidden="true"></span><span data-gl="loading">正在加载完整客户端…</span></p>
      </section>
      <section class="gl-notice" aria-labelledby="gl-credits">
        <h2 id="gl-credits" data-gl="creditsTitle">开源致谢</h2>
        <p><span data-gl="creditsIntro">本项目基于开源网页版客户端 </span><a href="https://github.com/DarkNeos/neos-ts" target="_blank" rel="noopener noreferrer">Neos (DarkNeos/neos-ts)</a><span data-gl="creditsThanks"> 修改，感谢 Neos 原作者与贡献者的开发和开源分享。</span></p>
        <p><span data-gl="sourceIntro">本项目开源地址位于：</span> <a href="https://github.com/301zrg/srvprotiantiweb" target="_blank" rel="noopener noreferrer">srvprotiantiweb</a></p>
      </section>
      <section class="gl-notice" aria-labelledby="gl-copyright">
        <h2 id="gl-copyright" data-gl="copyrightTitle">版权声明</h2>
        <p data-gl="copyrightText">本网页项目为开源、非盈利的爱好者项目。游戏王相关名称、卡图等素材的版权归各自权利人所有。如相关权利人提出要求，本网页可能随时调整或下架，敬请理解。</p>
      </section>
    </main>
  </div>
</div>`;
}

export function goatLandingStyle() {
  return `
#goat-landing{position:fixed;inset:0;z-index:1100;display:flex;flex-direction:column;overflow:hidden;color:#293f46;background:radial-gradient(#eae4d3 .85px,transparent 1px) 0 0/18px 18px var(--goat-canvas-color,#fff8e8);font-family:system-ui,"PingFang SC","Microsoft YaHei",sans-serif;font-size:16px;line-height:1.5;-webkit-text-size-adjust:100%}
#goat-landing *{box-sizing:border-box}
#goat-landing button,#goat-landing select{font:inherit;margin:0;text-transform:none}
#goat-landing [hidden]{display:none!important}
.gl-nav{flex:0 0 auto;width:100%;height:3.5rem;display:flex;align-items:center;gap:1.5rem;padding:0 2rem 0 1rem;background:#fffef8;border-bottom:1px solid #ced9d6}
.gl-brand{color:#166b65;font-size:16px;font-weight:700;line-height:3.5rem;text-decoration:none;white-space:nowrap;padding:0 10px}
.gl-link{appearance:none;-webkit-appearance:none;border:0;background:transparent;color:#536b76;font-size:.825rem!important;line-height:3.5rem;height:3.5rem;padding:0;cursor:pointer;white-space:nowrap;transition:color .2s,box-shadow .2s}
.gl-link:hover,.gl-link:focus-visible{color:#166b65;box-shadow:inset 0 -3px #166b65}
.gl-spacer{flex:1 1 auto}
.gl-lang{height:40px;width:112px;min-width:0;padding:0 6px 0 10px;border:1px solid #bdcfcb;border-radius:8px;background:#fffef8;color:#293f46;font-size:14px!important;cursor:pointer}
.gl-gear{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border:1px solid #bdcfcb;border-radius:8px;background:#fffef8;color:#293f46;cursor:pointer}
.gl-gear:hover{color:#166b65;border-color:#166b65}
.gl-link:focus-visible,.gl-gear:focus-visible,.gl-lang:focus-visible,.gl-btn:focus-visible,.gl-notice a:focus-visible{outline:2px solid #166b65;outline-offset:2px}
.gl-scroll{flex:1 1 auto;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:32px 24px;display:flex;flex-direction:column}
.gl-main{width:100%;max-width:640px;margin:auto;display:flex;flex-direction:column;gap:16px;flex-shrink:0}
.gl-hero{position:relative;margin-bottom:8px;text-align:left}
.gl-hero h1{margin:0 0 12px;padding-right:100px;color:#166b65;font-size:2rem;font-weight:700;line-height:1.25;letter-spacing:-.5px}
.gl-subtitle{margin:8px 0 22px!important;padding-right:94px;color:#293f46;font-size:13px!important;line-height:1.6}
.gl-fan{position:absolute;right:20px;top:6px;width:42px;height:66px;pointer-events:none}
.gl-fan i{position:absolute;top:0;left:0;display:block;width:42px;height:60px;border:1px solid #2d1205;border-radius:3px;box-shadow:0 2px 6px #17282836;background:radial-gradient(ellipse at center,#3a1607 0 17%,#c97a2b 18% 24%,#4e1d08 25% 32%,#d9913a 33% 40%,#3c1405 41% 52%,#a55319 53% 62%,#2b0e03 63% 100%)}
.gl-fan i:nth-child(1){left:-20px;top:6px;transform:rotate(-16deg)}
.gl-fan i:nth-child(2){left:0;top:0;z-index:1}
.gl-fan i:nth-child(3){left:20px;top:6px;transform:rotate(16deg)}
.gl-actions{display:flex;flex-direction:column;gap:12px;width:100%;max-width:440px;margin:0 auto}
.gl-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:46px;padding:8px 20px;border:1px solid #bdcfcb;border-radius:10px;background:#fffef8;color:#293f46;font-size:16px;font-weight:500;line-height:1.5;cursor:pointer;touch-action:manipulation;transition:background .15s,color .15s}
.gl-btn.gl-btn-primary{background:#166b65;border-color:#166b65;color:#fff}
.gl-btn:active{transform:translateY(1px)}
.gl-status{display:flex;align-items:center;justify-content:center;gap:8px;margin:14px 0 0;padding:8px 12px;border-radius:8px;background:#e6f0ed;color:#166b65;font-size:13px;line-height:1.5}
.gl-spinner{flex:0 0 auto;width:14px;height:14px;border:2px solid #166b6555;border-top-color:#166b65;border-radius:50%;animation:gl-spin .8s linear infinite}
@keyframes gl-spin{to{transform:rotate(360deg)}}
.gl-notice{padding:18px 20px;border:1px solid #ced9d6;border-radius:12px;background:#fffef8;color:#536b76;font-size:.875rem;line-height:1.7}
.gl-notice h2{margin:0 0 8px;color:#293f46;font-size:1rem;font-weight:600;line-height:1.5}
.gl-notice p{margin:8px 0 0}
.gl-notice a{color:#166b65;overflow-wrap:anywhere;text-decoration:none}
.gl-notice a:hover{text-decoration:underline}
@media (max-width:480px){.gl-scroll{padding:24px 16px}.gl-hero h1{font-size:1.75rem}.gl-notice{padding:16px}}
@media (max-width:700px){.gl-brand{display:none}}
@media (max-width:1024px),(max-height:600px) and (pointer:coarse),(hover:none) and (pointer:coarse){.gl-nav{padding:0 .5rem;gap:.5rem;flex-wrap:nowrap}.gl-link{font-size:.85rem!important;min-width:44px;height:44px;line-height:normal;display:inline-flex;align-items:center;justify-content:center}.gl-gear{width:44px;height:44px;min-width:44px;min-height:44px}}
@media (max-width:360px){.gl-nav{gap:4px;padding:0 6px}.gl-lang{width:94px;min-width:94px}}
@media (prefers-reduced-motion:reduce){.gl-spinner{animation:none}}
`;
}

export function goatLandingScript() {
  return `(function(){
  var root=document.getElementById("goat-landing");
  if(!root)return;
  var COPY={
    cn:{connect:"联机",decks:"卡组",title:"GOAT 网页决斗",subtitle:"2005 年 4 月禁限表 · MR1 · BO3 · 卡片资料暂为中文",start:"进入联机",edit:"编辑卡组",creditsTitle:"开源致谢",creditsIntro:"本项目基于开源网页版客户端 ",creditsThanks:" 修改，感谢 Neos 原作者与贡献者的开发和开源分享。",sourceIntro:"本项目开源地址位于：",copyrightTitle:"版权声明",copyrightText:"本网页项目为开源、非盈利的爱好者项目。游戏王相关名称、卡图等素材的版权归各自权利人所有。如相关权利人提出要求，本网页可能随时调整或下架，敬请理解。",settings:"设置",language:"界面语言",loading:"正在加载完整客户端…"},
    en:{connect:"Online",decks:"Decks",title:"GOAT 网页决斗",subtitle:"2005 年 4 月禁限表 · MR1 · BO3 · 卡片资料暂为中文",start:"Play online",edit:"Edit decks",creditsTitle:"Open-source credits",creditsIntro:"This project is adapted from the open-source web client ",creditsThanks:". Thanks to the Neos authors and contributors for their work and for sharing it as open source.",sourceIntro:"This project's source code is available at:",copyrightTitle:"Copyright notice",copyrightText:"This is an open-source, non-profit fan project. Yu-Gi-Oh! names, card artwork and other materials belong to their respective rights holders. This website may be changed or taken offline at any time at their request. Thank you for your understanding.",settings:"Settings",language:"Interface language",loading:"Loading the full client…"},
    ja:{connect:"オンライン",decks:"デッキ",title:"GOAT 网页决斗",subtitle:"2005 年 4 月禁限表 · MR1 · BO3 · 卡片资料暂为中文",start:"オンライン対戦",edit:"デッキ編集",creditsTitle:"オープンソースへの謝辞",creditsIntro:"本プロジェクトはオープンソースのウェブクライアント ",creditsThanks:" を基に改修しています。Neos の作者と貢献者の皆様に、開発とソースコードの公開を感謝します。",sourceIntro:"このプロジェクトのソースコード：",copyrightTitle:"著作権について",copyrightText:"本サイトはオープンソース・非営利のファンプロジェクトです。遊戯王の名称、カード画像などの権利は各権利者に帰属します。権利者からの要請により、予告なく変更または公開を終了する場合があります。ご了承ください。",settings:"設定",language:"表示言語",loading:"クライアントを読み込み中…"},
    ko:{connect:"온라인",decks:"덱",title:"GOAT 网页决斗",subtitle:"2005 年 4 月禁限表 · MR1 · BO3 · 卡片资料暂为中文",start:"온라인 대전",edit:"덱 편집",creditsTitle:"오픈 소스 감사 인사",creditsIntro:"이 프로젝트는 오픈 소스 웹 클라이언트 ",creditsThanks:"를 바탕으로 수정했습니다. 개발과 소스 공개에 힘써 주신 Neos 원작자와 기여자 여러분께 감사드립니다.",sourceIntro:"이 프로젝트의 소스 코드:",copyrightTitle:"저작권 안내",copyrightText:"이 웹사이트는 오픈 소스 비영리 팬 프로젝트입니다. 유희왕 명칭, 카드 이미지 등 자료의 권리는 각 권리자에게 있습니다. 권리자의 요청에 따라 언제든지 사이트를 변경하거나 운영을 중단할 수 있으니 양해 부탁드립니다.",settings:"설정",language:"표시 언어",loading:"전체 클라이언트를 불러오는 중…"}
  };
  var LOCALES={cn:"zh-CN",en:"en-US",ja:"ja-JP",ko:"ko-KR"};
  var LANGS=["cn","en","ja","ko"];
  function norm(v){
    v=String(v==null?"":v).trim().toLowerCase();
    if(v==="zh"||v==="cn"||v==="zh-cn")return "cn";
    if(v==="en"||v==="en-us")return "en";
    if(v==="ja"||v==="ja-jp")return "ja";
    if(v==="ko"||v==="ko-kr")return "ko";
    return null;
  }
  function linkLanguage(){
    try{
      var u=new URL(location.href),hash=u.hash,at=hash.indexOf("?"),hp=new URLSearchParams(at<0?"":hash.slice(at+1));
      return norm(hp.get("lang"))||norm(u.searchParams.get("lang"));
    }catch(e){return null}
  }
  function detect(){
    var linked=linkLanguage();
    if(linked)return linked;
    try{var stored=localStorage.getItem("language");if(LANGS.indexOf(stored)>=0)return stored}catch(e){}
    var preferred=(navigator.languages&&navigator.languages.length)?navigator.languages:[navigator.language||""];
    for(var i=0;i<preferred.length;i++){
      var p=String(preferred[i]).toLowerCase().split("-")[0];
      if(p==="zh")return "cn";
      if(p==="en")return "en";
      if(p==="ja")return "ja";
      if(p==="ko")return "ko";
    }
    return "en";
  }
  var lang=detect();
  function apply(next){
    lang=next;
    var text=COPY[lang]||COPY.en;
    root.setAttribute("data-lang",lang);
    document.documentElement.lang=LOCALES[lang];
    root.querySelectorAll("[data-gl]").forEach(function(el){
      var value=text[el.getAttribute("data-gl")];
      if(typeof value==="string")el.textContent=value;
    });
    root.querySelectorAll("[data-gl-aria]").forEach(function(el){
      var value=text[el.getAttribute("data-gl-aria")];
      if(typeof value==="string")el.setAttribute("aria-label",value);
    });
    var select=document.getElementById("gl-lang");
    if(select&&select.value!==lang)select.value=lang;
  }
  apply(lang);
  function setBusy(){
    var status=document.getElementById("gl-status");
    if(status)status.hidden=false;
    root.setAttribute("data-activating","true");
  }
  function open(route,settings){
    if(settings)window.__goatOpenSettings=true;
    if(typeof route==="string"&&route){
      var target="#/"+route.replace(/^\\/+/, "");
      if(location.hash!==target)location.hash=target;
    }
    setBusy();
    (window.__goatRequests=window.__goatRequests||[]).push(route||"");
    if(typeof window.__goatStart==="function")window.__goatStart(route||"");
  }
  root.addEventListener("click",function(event){
    var target=event.target&&event.target.closest?event.target.closest("[data-goat-route],[data-goat-settings]"):null;
    if(!target)return;
    event.preventDefault();
    if(target.hasAttribute("data-goat-settings"))open("",true);
    else open(target.getAttribute("data-goat-route")||"");
  });
  var select=document.getElementById("gl-lang");
  if(select)select.addEventListener("change",function(){
    var next=norm(select.value)||"en";
    apply(next);
    try{localStorage.setItem("language",next)}catch(e){}
    try{
      var u=new URL(location.href),value=next==="cn"?"zh":next;
      if(u.searchParams.has("lang"))u.searchParams.set("lang",value);
      var hash=u.hash,at=hash.indexOf("?");
      if(at>=0){
        var params=new URLSearchParams(hash.slice(at+1));
        if(params.has("lang")){params.set("lang",value);u.hash=hash.slice(0,at)+"?"+params.toString()}
      }
      history.replaceState(history.state,"",u.href);
    }catch(e){}
  });
  if(location.hash&&location.hash.indexOf("#/")===0&&!/^#\\/?$/.test(location.hash))setBusy();
})();`;
}
