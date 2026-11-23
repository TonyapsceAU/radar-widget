(function(){
  var lastLiveMsg='';
  var liveToggle=false;
  function getOrCreateChartLive(){
    var live=document.getElementById('lumi-chart-live');
    if(!live&&document.body){
      live=document.createElement('div');
      live.id='lumi-chart-live';
      live.setAttribute('role','status');
      live.setAttribute('aria-live','polite');
      live.setAttribute('aria-atomic','true');
      live.style.cssText='position:absolute;width:1px;height:1px;padding:0;margin:-1px;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0;';
      document.body.appendChild(live);
    }
    return live;
  }
  function announceChartMsg(msg){
    var live=getOrCreateChartLive();
    if(!live||!msg)return;
    if(msg===lastLiveMsg)liveToggle=!liveToggle;
    else{lastLiveMsg=msg;liveToggle=false;}
    while(live.childNodes.length)live.removeChild(live.childNodes[0]);
    live.appendChild(document.createTextNode(liveToggle?(msg+'\u00a0'):msg));
  }
  function showChartKbdBadge(anchorEl,msg){
    try{
      var wrap=(anchorEl&&anchorEl.parentElement)||document.body;
      if(!wrap)return;
      var cs=window.getComputedStyle?window.getComputedStyle(wrap):null;
      if(cs&&cs.position==='static')wrap.style.position='relative';
      var badge=wrap.querySelector('.lumi-chart-kbd-tip');
      if(!msg){
        if(badge)badge.style.display='none';
        return;
      }
      if(!badge){
        badge=document.createElement('div');
        badge.className='lumi-chart-kbd-tip';
        badge.setAttribute('aria-hidden','true');
        badge.style.cssText='position:absolute;top:8px;right:8px;z-index:20;max-width:88%;padding:6px 12px;border-radius:8px;font-family:var(--ff-sans,sans-serif);font-size:13px;font-weight:500;line-height:18px;background:var(--surface-bright,#ffffff);color:var(--on-surface,#000000);border:1px solid var(--primary,#3186ff);box-shadow:0 2px 8px rgba(0,0,0,0.14);pointer-events:none;';
        wrap.appendChild(badge);
      }
      badge.style.display='block';
      while(badge.childNodes.length)badge.removeChild(badge.childNodes[0]);
      badge.appendChild(document.createTextNode(msg));
    }catch(e){}
  }
  function syncSliders(){
    try{
      document.querySelectorAll('input[type="range"], .lumi-slider').forEach(function(r){
        if(!r||r.type!=='range')return;
        var mn=parseFloat(r.min||'0'),mx=parseFloat(r.max||'100'),v=parseFloat(r.value);
        if(isNaN(v))v=(mn+mx)/2;
        var p=mx>mn?((v-mn)/(mx-mn))*100:50;
        r.style.setProperty('--progress',p+'%');
        r.style.removeProperty('--slider-fill');
      });
    }catch(e){}
  }
  var isSyncingA11y=false;
  var kSelectableClsRe=new RegExp('\\b(lumi-segmented-\\w+|lumi-'+'chip\\S*|lumi-pill\\S*|togglable|toggle-btn|filter-btn|mode-btn|strategy-btn|tab-btn|option-btn|pill|chip)\\b','i');
  var kActiveTokenRe=/^(?:is-|btn-|chip-|tab-|pill-|mode-|seg-|filter-|opt-|strategy-)?(?:active|selected|current)(?:-\w+)?$/i;
  var kActionBtnTxtRe=/^(?:reset|clear|cancel|submit|apply|calculate|run|play|pause|stop|step|next|prev|previous|back|close|delete|remove|add|export|copy|share|download|save|undo|redo|randomize)\b/i;
  function hasActiveClass(b){
    if(!b||b.nodeType!==1)return false;
    if(b.getAttribute('data-active')==='true'||b.getAttribute('data-selected')==='true')return true;
    var cls=typeof b.className==='string'?b.className:'';
    if(!cls)return false;
    var toks=cls.trim().split(/\s+/);
    for(var i=0;i<toks.length;i++){
      if(kActiveTokenRe.test(toks[i]))return true;
    }
    return false;
  }
  function hasSelectableDataAttr(b){
    return b&&(b.hasAttribute('data-filter')||b.hasAttribute('data-mode')||b.hasAttribute('data-strategy')||b.hasAttribute('data-view')||b.hasAttribute('data-category')||b.hasAttribute('data-period')||b.hasAttribute('data-option')||b.hasAttribute('data-tab')||b.hasAttribute('data-term'));
  }
  function getBtnGroup(b){
    if(!b)return null;
    return b.closest('[role="radiogroup"], [role="tablist"], [role="toolbar"], [class*="segmented"], [class*="tab-bar"], [class*="toggle-group"], [class*="btn-group"], [class*="filter-group"], [class*="pill-group"], [class*="chip-group"]')||b.parentElement;
  }
  function getGroupButtons(b){
    var grp=getBtnGroup(b);
    if(!grp)return b?[b]:[];
    if(grp===b.parentElement){
      return Array.from(grp.children).filter(function(c){return c.tagName==='BUTTON';});
    }
    return Array.from(grp.querySelectorAll('button'));
  }
  function detectVisualActiveInGroup(sibs){
    if(sibs.some(hasActiveClass)){
      return{hasSignal:true,isActive:function(b){return hasActiveClass(b);}};
    }
    if(sibs.length>=2){
      var kTonalCls='lumi-'+'btn--tonal';
      var kPrimCls='lumi-'+'btn--primary';
      var tonal=sibs.filter(function(s){return s.classList&&s.classList.contains(kTonalCls);});
      if(tonal.length>=1&&tonal.length<sibs.length){
        return{hasSignal:true,isActive:function(b){return b.classList&&b.classList.contains(kTonalCls);}};
      }
      var hasActionTxt=sibs.some(function(s){return kActionBtnTxtRe.test((s.textContent||'').trim());});
      if(!hasActionTxt){
        var prim=sibs.filter(function(s){return s.classList&&s.classList.contains(kPrimCls);});
        if(prim.length>=1&&prim.length<sibs.length){
          return{hasSignal:true,isActive:function(b){return b.classList&&b.classList.contains(kPrimCls);}};
        }
        var withBg=sibs.filter(function(s){
          var bg=(s.style&&(s.style.backgroundColor||s.style.background)||'').trim();
          return bg&&bg!=='transparent'&&bg!=='none'&&!/surface|fff|0000/i.test(bg);
        });
        if(withBg.length===1){
          return{hasSignal:true,isActive:function(b){return withBg.indexOf(b)>=0;}};
        }
      }
    }
    return{hasSignal:false,isActive:function(){return false;}};
  }
  function isSelectableBtn(b){
    if(!b||b.tagName!=='BUTTON')return false;
    var role=b.getAttribute('role');
    if(role==='tab'||role==='radio'||role==='switch'||role==='menuitem'||b.hasAttribute('aria-expanded')||b.hasAttribute('aria-selected')||b.hasAttribute('aria-checked')||b.classList.contains('lumi-sort-btn'))return false;
    var cls=typeof b.className==='string'?b.className:'';
    if(kSelectableClsRe.test(cls)||hasActiveClass(b)||b.hasAttribute('aria-pressed')||hasSelectableDataAttr(b))return true;
    var sibs=getGroupButtons(b);
    if(sibs.length>=2){
      if(sibs.some(function(s){return kSelectableClsRe.test(typeof s.className==='string'?s.className:'')||hasActiveClass(s)||s.hasAttribute('aria-pressed')||hasSelectableDataAttr(s);})){
        return true;
      }
      if(detectVisualActiveInGroup(sibs).hasSignal)return true;
    }
    return false;
  }
  function fixDeleteButtons(){
    try{
      document.querySelectorAll('button:not([aria-label]):not([aria-labelledby])').forEach(function(b){
        var t=(b.textContent||'').trim();
        if(t==='\u00d7'||t==='✕'||t==='✖'||t==='&times;'||((t==='x'||t==='X')&&!isSelectableBtn(b))){
          b.setAttribute('aria-label','Delete');
        }
      });
    }catch(e){}
  }
  function fixFormGroups(){
    try{
      document.querySelectorAll('input:not([type="hidden"]):not([aria-label]):not([aria-labelledby]), select:not([aria-label]):not([aria-labelledby]), textarea:not([aria-label]):not([aria-labelledby])').forEach(function(inp){
        if(inp.id&&document.querySelector('label[for="'+CSS.escape(inp.id)+'"]'))return;
        if(inp.closest('label'))return;
        var ph=inp.getAttribute('placeholder');
        if(ph)inp.setAttribute('aria-label',ph);
      });
      var rawCandidates=new Set();
      document.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(function(inp){
        var row=inp.parentElement;
        while(row&&row!==document.body){
          var p=row.parentElement;
          if(p&&p!==document.body&&p.children.length>=2){
            rawCandidates.add(p);
          }
          row=p;
        }
      });
      var validContainers=[];
      rawCandidates.forEach(function(container){
        var rows=Array.from(container.children).filter(function(ch){
          return ch.querySelectorAll&&ch.querySelectorAll('input:not([type="hidden"]), select, textarea').length>=2;
        });
        if(rows.length>=2)validContainers.push({container:container,rows:rows});
      });
      validContainers.forEach(function(entry){
        var container=entry.container;
        var hasInnerCandidate=validContainers.some(function(other){
          return other.container!==container&&container.contains(other.container);
        });
        if(hasInnerCandidate)return;
        var baseLabel='Item';
        var prev=container.previousElementSibling;
        if(prev){
          var hdr=(/^H[1-6]$/.test(prev.tagName)||prev.matches('[role="heading"], [class*="card-title"]'))?prev:prev.querySelector('h1, h2, h3, h4, h5, h6, [role="heading"], [class*="card-title"]');
          if(hdr){
            baseLabel=(hdr.textContent||'').trim().replace(/s$/i,'')||'Item';
          }
        }
        entry.rows.forEach(function(r,idx){
          if(!r.hasAttribute('role')&&r.tagName!=='FIELDSET'){
            r.setAttribute('role','group');
          }
          if(r.getAttribute('role')==='group'&&(!r.hasAttribute('aria-label')||r.dataset.lumiAutoGroup==='1')&&!r.hasAttribute('aria-labelledby')){
            r.setAttribute('aria-label',baseLabel+' '+(idx+1));
            r.dataset.lumiAutoGroup='1';
          }
        });
      });
    }catch(e){}
  }
  function isBtnActiveState(b){
    return hasActiveClass(b)||b.getAttribute('aria-checked')==='true'||b.getAttribute('aria-selected')==='true'||b.getAttribute('aria-pressed')==='true';
  }
  function syncSelectableButtons(){
    if(isSyncingA11y)return;
    isSyncingA11y=true;
    try{
      document.querySelectorAll('[role="radiogroup"]').forEach(function(rg){
        rg.querySelectorAll('button').forEach(function(b){
          if(!b.hasAttribute('role'))b.setAttribute('role','radio');
        });
      });
      document.querySelectorAll('[role="tablist"], [class*="tab-bar"]').forEach(function(tl){
        if(!tl.hasAttribute('role'))tl.setAttribute('role','tablist');
        tl.querySelectorAll('button').forEach(function(b){
          if(!b.hasAttribute('role'))b.setAttribute('role','tab');
        });
      });
      document.querySelectorAll('button[role="radio"]').forEach(function(b){
        var p=getBtnGroup(b);
        if(p&&!p.hasAttribute('role'))p.setAttribute('role','radiogroup');
        var sibs=p?Array.from(p.querySelectorAll('button[role="radio"]')):[b];
        var sig=detectVisualActiveInGroup(sibs);
        if(sig.hasSignal){
          var wanted=sig.isActive(b)?'true':'false';
          if(b.getAttribute('aria-checked')!==wanted)b.setAttribute('aria-checked',wanted);
        }else if(sibs.some(function(s){return s.dataset&&s.dataset.lumiClickedActive==='1';})){
          var cWanted=(b.dataset&&b.dataset.lumiClickedActive==='1')?'true':'false';
          if(b.getAttribute('aria-checked')!==cWanted)b.setAttribute('aria-checked',cWanted);
        }else if(!b.hasAttribute('aria-checked')){
          var pressed=b.getAttribute('aria-pressed');
          b.setAttribute('aria-checked',pressed==='true'?'true':'false');
        }
        if(b.hasAttribute('aria-pressed'))b.removeAttribute('aria-pressed');
      });
      document.querySelectorAll('button[role="tab"]').forEach(function(b){
        var p=getBtnGroup(b);
        if(p&&!p.hasAttribute('role'))p.setAttribute('role','tablist');
        var sibs=p?Array.from(p.querySelectorAll('button[role="tab"]')):[b];
        var sig=detectVisualActiveInGroup(sibs);
        if(sig.hasSignal){
          var wanted=sig.isActive(b)?'true':'false';
          if(b.getAttribute('aria-selected')!==wanted)b.setAttribute('aria-selected',wanted);
        }else if(sibs.some(function(s){return s.dataset&&s.dataset.lumiClickedActive==='1';})){
          var cWanted=(b.dataset&&b.dataset.lumiClickedActive==='1')?'true':'false';
          if(b.getAttribute('aria-selected')!==cWanted)b.setAttribute('aria-selected',cWanted);
        }else if(!b.hasAttribute('aria-selected')){
          var pressed=b.getAttribute('aria-pressed');
          b.setAttribute('aria-selected',pressed==='true'?'true':'false');
        }
        if(b.hasAttribute('aria-pressed'))b.removeAttribute('aria-pressed');
      });
      document.querySelectorAll('button').forEach(function(b){
        if(!isSelectableBtn(b))return;
        var sibs=getGroupButtons(b);
        if(sibs.length>=2){
          var p=getBtnGroup(b);
          if(p&&p!==document.body&&!p.hasAttribute('role'))p.setAttribute('role','group');
        }
        var sig=detectVisualActiveInGroup(sibs);
        if(sig.hasSignal){
          var wanted=sig.isActive(b)?'true':'false';
          if(b.getAttribute('aria-pressed')!==wanted){
            b.setAttribute('aria-pressed',wanted);
            b.setAttribute('data-lumi-auto-pressed','1');
          }
          return;
        }
        if(sibs.some(function(s){return s.dataset&&s.dataset.lumiClickedActive!==undefined;})){
          var cWanted=(b.dataset&&b.dataset.lumiClickedActive==='1')?'true':'false';
          if(b.getAttribute('aria-pressed')!==cWanted){
            b.setAttribute('aria-pressed',cWanted);
            b.setAttribute('data-lumi-auto-pressed','1');
          }
          return;
        }
        if(b.hasAttribute('aria-pressed')&&b.getAttribute('data-lumi-auto-pressed')!=='1')return;
        var anyAuthorPressed=sibs.some(function(s){return s.getAttribute('aria-pressed')==='true'&&s.getAttribute('data-lumi-auto-pressed')!=='1';});
        var defActive=!anyAuthorPressed&&sibs.length>=2&&sibs[0]===b&&hasSelectableDataAttr(b);
        var defWanted=defActive?'true':'false';
        if(b.getAttribute('aria-pressed')!==defWanted){
          b.setAttribute('aria-pressed',defWanted);
          b.setAttribute('data-lumi-auto-pressed','1');
        }
      });
      document.querySelectorAll('[role="radiogroup"], [role="tablist"], [role="toolbar"], [role="group"], [class*="segmented-group"], [class*="tab-bar"], [class*="chip-group"]').forEach(function(grp){
        var gRole=grp.getAttribute('role');
        var btns=Array.from(grp.querySelectorAll('button:not([disabled])')).filter(function(b){
          return gRole==='radiogroup'||gRole==='tablist'||gRole==='toolbar'||b.hasAttribute('aria-pressed')||b.hasAttribute('aria-checked')||b.hasAttribute('aria-selected')||isSelectableBtn(b);
        });
        if(btns.length<2)return;
        var focusedIdx=btns.indexOf(document.activeElement);
        var activeIdx=-1;
        if(gRole==='toolbar'&&focusedIdx>=0){
          activeIdx=focusedIdx;
        }else{
          for(var i=0;i<btns.length;i++){
            if(isBtnActiveState(btns[i])){activeIdx=i;break;}
          }
          if(activeIdx<0)activeIdx=focusedIdx>=0?focusedIdx:0;
        }
        btns.forEach(function(b,idx){
          b.setAttribute('tabindex',idx===activeIdx?'0':'-1');
        });
      });
    }catch(e){}
    isSyncingA11y=false;
  }
  document.addEventListener('keydown',function(ev){
    if(ev.key!=='ArrowRight'&&ev.key!=='ArrowLeft'&&ev.key!=='ArrowDown'&&ev.key!=='ArrowUp'&&ev.key!=='Home'&&ev.key!=='End')return;
    var btn=ev.target&&ev.target.closest?ev.target.closest('button'):null;
    if(!btn||btn.classList.contains('lumi-sort-btn'))return;
    var grp=btn.closest('[role="radiogroup"], [role="tablist"], [role="toolbar"], [role="group"], [class*="segmented-group"], [class*="tab-bar"], [class*="chip-group"]');
    var btns=[];
    if(grp){
      var grpRole=grp.getAttribute('role');
      btns=Array.from(grp.querySelectorAll('button:not([disabled])')).filter(function(b){
        return grpRole==='radiogroup'||grpRole==='tablist'||grpRole==='toolbar'||b.hasAttribute('aria-pressed')||b.hasAttribute('aria-checked')||b.hasAttribute('aria-selected')||isSelectableBtn(b);
      });
    }else{
      var sibs=getGroupButtons(btn).filter(function(c){return !c.disabled;});
      if(sibs.length>=2&&sibs.some(function(s){return isSelectableBtn(s)||s.getAttribute('role')==='radio'||s.getAttribute('role')==='tab';})){
        grp=getBtnGroup(btn);
        btns=sibs;
      }
    }
    if(btns.length<2)return;
    var cur=btns.indexOf(btn);
    if(cur<0)return;
    ev.preventDefault();
    var next=cur;
    if(ev.key==='ArrowRight'||ev.key==='ArrowDown')next=(cur+1)%btns.length;
    else if(ev.key==='ArrowLeft'||ev.key==='ArrowUp')next=(cur-1+btns.length)%btns.length;
    else if(ev.key==='Home')next=0;
    else if(ev.key==='End')next=btns.length-1;
    var target=btns[next];
    if(!target)return;
    var gRole=grp?grp.getAttribute('role'):null;
    if(gRole==='radiogroup'||gRole==='tablist'||gRole==='toolbar'||gRole==='group'||(grp&&grp.matches&&grp.matches('[class*="segmented-group"], [class*="tab-bar"], [class*="chip-group"]'))){
      btns.forEach(function(b,i){b.setAttribute('tabindex',i===next?'0':'-1');});
    }
    target.focus();
    var tRole=target.getAttribute('role');
    var activeSibs=btns.filter(isBtnActiveState);
    var isMultiSelect=gRole==='toolbar'||btns.some(function(b){return b.classList&&b.classList.contains('togglable');});
    if(tRole==='radio'||tRole==='tab'||gRole==='radiogroup'||gRole==='tablist'||(grp&&grp.matches&&grp.matches('[class*="segmented-group"], [class*="tab-bar"]'))||(!isMultiSelect&&activeSibs.length===1)){
      target.click();
    }
    setTimeout(syncSelectableButtons,0);
  });
  var lastSortedColIndex=-1;
  var lastSortedTable=null;
  function isThExplicitlySortable(th){
    return th.hasAttribute('onclick')||th.hasAttribute('data-sort')||th.hasAttribute('data-col')||th.hasAttribute('data-key')||th.matches('.sortable, .is-sortable, [aria-sort]')||(window.getComputedStyle&&window.getComputedStyle(th).cursor==='pointer');
  }
  function syncSortableTables(){
    try{
      document.querySelectorAll('table').forEach(function(tbl){
        var hdrRow=tbl.querySelector('thead tr')||tbl.querySelector('tr');
        var ths=hdrRow?Array.from(hdrRow.querySelectorAll('th')):[];
        if(!ths.length)return;
        var explicitCount=ths.filter(isThExplicitlySortable).length;
        if(!explicitCount)return;
        var hasPerColHints=ths.some(function(th){
          return th.hasAttribute('onclick')||th.hasAttribute('data-sort')||th.hasAttribute('data-col')||th.hasAttribute('data-key')||th.matches('.sortable, .is-sortable');
        });
        ths.forEach(function(th,idx){
          var txt=(th.textContent||'').trim();
          if(!txt||th.matches('.no-sort, [data-sortable="false"]')||th.querySelector('input, select, textarea'))return;
          if(hasPerColHints&&!isThExplicitlySortable(th))return;
          var isAsc=/[▲▴↑]/.test(txt)||th.matches('.asc, .sort-asc, .is-asc, [data-order="asc"], [data-dir="asc"]');
          var isDesc=/[▼▾↓]/.test(txt)||th.matches('.desc, .sort-desc, .is-desc, [data-order="desc"], [data-dir="desc"]');
          var sortVal=isAsc?'ascending':(isDesc?'descending':'none');
          th.setAttribute('aria-sort',sortVal);
          var walker=document.createTreeWalker(th,NodeFilter.SHOW_TEXT,null,false);
          var tnodes=[];
          while(walker.nextNode())tnodes.push(walker.currentNode);
          tnodes.forEach(function(tn){
            if(tn.parentElement&&tn.parentElement.getAttribute('aria-hidden')==='true')return;
            if(/[▲▼▴▾↑↓↕]/.test(tn.nodeValue)){
              var frag=document.createDocumentFragment();
              tn.nodeValue.split(/([▲▼▴▾↑↓↕]+)/).forEach(function(part){
                if(!part)return;
                if(/[▲▼▴▾↑↓↕]/.test(part)){
                  var sp=document.createElement('span');
                  sp.setAttribute('aria-hidden','true');
                  sp.appendChild(document.createTextNode(part));
                  frag.appendChild(sp);
                }else{
                  frag.appendChild(document.createTextNode(part));
                }
              });
              if(tn.parentNode)tn.parentNode.replaceChild(frag,tn);
            }
          });
          var btn=th.querySelector('button');
          if(!btn){
            btn=document.createElement('button');
            btn.type='button';
            btn.className='lumi-sort-btn';
            btn.style.cssText='all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:4px;font:inherit;color:inherit;letter-spacing:inherit;text-transform:inherit;text-align:inherit;width:100%;justify-content:inherit;border-radius:4px;';
            for(var a=0;a<th.attributes.length;a++){
              var an=th.attributes[a].name;
              if(an.indexOf('data-')===0)btn.setAttribute(an,th.attributes[a].value);
            }
            while(th.childNodes.length)btn.appendChild(th.childNodes[0]);
            th.appendChild(btn);
          }
          if(!th.dataset.lumiSortBound){
            th.dataset.lumiSortBound='1';
            th.addEventListener('click',function(){
              lastSortedTable=tbl;
              lastSortedColIndex=idx;
              setTimeout(function(){
                syncSortableTables();
                if(lastSortedTable===tbl&&lastSortedColIndex===idx){
                  var curRow=tbl.querySelector('thead tr')||tbl.querySelector('tr');
                  var curThs=curRow?curRow.querySelectorAll('th'):[];
                  var targetBtn=curThs[idx]&&curThs[idx].querySelector('button');
                  if(targetBtn&&document.activeElement!==targetBtn)targetBtn.focus();
                }
              },0);
            });
          }
        });
      });
    }catch(e){}
  }
  function formatChartVal(v){
    if(v===null||v===undefined)return '';
    if(typeof v==='object'){
      if(v.label||v.name){
        var nm=v.label||v.name;
        if(v.x!==undefined&&v.y!==undefined)return [nm,'('+v.x+', '+v.y+')'].join(' ');
      }
      if(v.y!==undefined&&v.x!==undefined&&typeof v.x==='number')return '('+v.x+', '+v.y+')';
      if(v.y!==undefined)return String(v.y);
      return JSON.stringify(v);
    }
    return String(v);
  }
  function buildChartSteps(chart){
    var cfg=chart.config||{};
    var data=chart.data||cfg.data||{};
    var labels=Array.isArray(data.labels)?data.labels:[];
    var dsList=Array.isArray(data.datasets)?data.datasets:[];
    var type=(cfg.type||'').toString();
    var visDs=[];
    for(var d=0;d<dsList.length;d++){
      var meta=chart.getDatasetMeta?chart.getDatasetMeta(d):null;
      var hidden=(meta&&meta.hidden===true)||(dsList[d]&&dsList[d].hidden===true);
      if(!hidden&&dsList[d]&&Array.isArray(dsList[d].data)&&dsList[d].data.length){
        visDs.push(d);
      }
    }
    if(!visDs.length)return[];
    var steps=[];
    if(type==='scatter'||type==='bubble'||!labels.length){
      var maxLen=0;
      visDs.forEach(function(d){if(dsList[d].data.length>maxLen)maxLen=dsList[d].data.length;});
      if(type==='scatter'||type==='bubble'){
        visDs.forEach(function(d){
          var arr=dsList[d].data;
          for(var i=0;i<arr.length;i++){
            if(arr[i]!==null&&arr[i]!==undefined)steps.push([{datasetIndex:d,index:i}]);
          }
        });
      }else{
        for(var idx=0;idx<maxLen;idx++){
          var els=[];
          visDs.forEach(function(d){
            if(idx<dsList[d].data.length&&dsList[d].data[idx]!==null&&dsList[d].data[idx]!==undefined){
              els.push({datasetIndex:d,index:idx});
            }
          });
          if(els.length)steps.push(els);
        }
      }
    }else{
      for(var c=0;c<labels.length;c++){
        var cEls=[];
        visDs.forEach(function(d){
          if(c<dsList[d].data.length&&dsList[d].data[c]!==null&&dsList[d].data[c]!==undefined){
            cEls.push({datasetIndex:d,index:c});
          }
        });
        if(cEls.length)steps.push(cEls);
      }
    }
    return steps;
  }
  function activateChartStep(chart,stepEls,stepIdx,totalSteps){
    var cv=chart&&chart['can'+'vas'];
    if(!stepEls||!stepEls.length)return;
    var pos={x:0,y:0};
    try{
      var fEl=stepEls[0];
      var meta=chart.getDatasetMeta?chart.getDatasetMeta(fEl.datasetIndex):null;
      var el=meta&&meta.data&&meta.data[fEl.index];
      if(el&&typeof el.tooltipPosition==='function')pos=el.tooltipPosition();
      else if(el&&el.x!==undefined&&el.y!==undefined)pos={x:el.x,y:el.y};
    }catch(e){}
    if(chart.setActiveElements)chart.setActiveElements(stepEls);
    if(chart.tooltip&&chart.tooltip.setActiveElements)chart.tooltip.setActiveElements(stepEls,pos);
    if(chart.update)chart.update('none');
    var msg='';
    try{
      var tt=chart.tooltip;
      if(tt&&Array.isArray(tt.body)&&tt.body.length){
        var tTitle=Array.isArray(tt.title)?tt.title.join(' '):'';
        var tLines=[];
        tt.body.forEach(function(b){
          if(b&&Array.isArray(b.lines))b.lines.forEach(function(l){if(l)tLines.push(l);});
        });
        if(tLines.length)msg=(tTitle?(tTitle+': '):'')+tLines.join('; ');
      }
    }catch(e){}
    if(!msg){
      var data=chart.data||{};
      var labels=Array.isArray(data.labels)?data.labels:[];
      var dsList=Array.isArray(data.datasets)?data.datasets:[];
      var f=stepEls[0];
      var lbl=labels[f.index]!==undefined?String(labels[f.index]):('Point '+(stepIdx+1));
      var parts=stepEls.map(function(item){
        var ds=dsList[item.datasetIndex]||{};
        var dsLbl=ds.label||('Series '+(item.datasetIndex+1));
        var raw=ds.data&&ds.data[item.index];
        return [dsLbl,formatChartVal(raw)].join(': ');
      });
      msg=lbl+' — '+parts.join(', ');
    }
    var fullMsg=msg+' ('+(stepIdx+1)+' of '+totalSteps+')';
    announceChartMsg(fullMsg);
    var ttOpts=chart.options&&chart.options.plugins&&chart.options.plugins.tooltip;
    if(ttOpts&&ttOpts.enabled===false)showChartKbdBadge(cv,msg);
  }
  var kChartKbdHint=' Use Left and Right arrow keys to navigate data points.';
  function summarizeChart(chart){
    try{
      var cv=chart&&chart['can'+'vas'];
      if(!cv)return;
      cv.setAttribute('role','application');
      cv.setAttribute('aria-roledescription','interactive chart');
      if(!cv.hasAttribute('tabindex'))cv.setAttribute('tabindex','0');
      if(cv.style&&cv.style.outline==='none')cv.style.outline='';
      var cfg=chart.config||{};
      var data=chart.data||cfg.data||{};
      var labels=Array.isArray(data.labels)?data.labels:[];
      var datasets=Array.isArray(data.datasets)?data.datasets:[];
      var type=(cfg.type||'chart').toString();
      var titleEl=cv.closest('[class*="lumi-card"], section, .widget-container, body');
      var heading=titleEl?titleEl.querySelector('.lumi-chart-title, h1, h2, h3, h4'):null;
      var titleTxt=heading?(heading.textContent||'').trim():'';
      var parts=[];
      if(titleTxt)parts.push(titleTxt+' ('+type+' chart).');
      else parts.push(type.charAt(0).toUpperCase()+type.slice(1)+' chart.');
      datasets.slice(0,4).forEach(function(ds,di){
        var dsName=ds.label||('Series '+(di+1));
        var vals=Array.isArray(ds.data)?ds.data:[];
        var pairs=[];
        for(var i=0;i<Math.min(vals.length,8);i++){
          var valStr=formatChartVal(vals[i]);
          var lbl=labels[i]!==undefined?String(labels[i]):('Point '+(i+1));
          pairs.push(lbl+': '+valStr);
        }
        if(vals.length>8)pairs.push('and '+(vals.length-8)+' more');
        if(pairs.length)parts.push(dsName+' — '+pairs.join(', ')+'.');
      });
      var summary=parts.join(' ').split(/\s+/).slice(0,130).join(' ')+kChartKbdHint;
      if(!cv.hasAttribute('aria-label')||cv.dataset.lumiAutoLabel==='1'){
        cv.setAttribute('aria-label',summary);
        cv.dataset.lumiAutoLabel='1';
      }else{
        var curLbl=cv.getAttribute('aria-label')||'';
        if(!/arrow keys/i.test(curLbl)){
          cv.setAttribute('aria-label',curLbl.replace(/\.\s*$/,'')+'.'+kChartKbdHint);
        }
      }
      if(!cv.dataset.lumiChartKeyBound&&!cv.dataset.lumiKbdBound&&!cv.dataset.lumiKeyA11y){
        cv.dataset.lumiChartKeyBound='1';
        cv.dataset.lumiKbdBound='1';
        var stepCursor=-1;
        cv.addEventListener('keydown',function(ev){
          if(ev.defaultPrevented)return;
          if(ev.key==='Escape'){
            stepCursor=-1;
            if(chart.setActiveElements)chart.setActiveElements([]);
            if(chart.tooltip&&chart.tooltip.setActiveElements)chart.tooltip.setActiveElements([],{x:0,y:0});
            if(chart.update)chart.update('none');
            showChartKbdBadge(cv,'');
            return;
          }
          if(ev.key!=='ArrowRight'&&ev.key!=='ArrowLeft'&&ev.key!=='ArrowDown'&&ev.key!=='ArrowUp'&&ev.key!=='Home'&&ev.key!=='End')return;
          var steps=buildChartSteps(chart);
          if(!steps.length)return;
          ev.preventDefault();
          if(ev.key==='ArrowRight'||ev.key==='ArrowDown')stepCursor=(stepCursor+1)%steps.length;
          else if(ev.key==='ArrowLeft'||ev.key==='ArrowUp')stepCursor=stepCursor<=0?(steps.length-1):(stepCursor-1);
          else if(ev.key==='Home')stepCursor=0;
          else if(ev.key==='End')stepCursor=steps.length-1;
          activateChartStep(chart,steps[stepCursor],stepCursor,steps.length);
        });
        cv.addEventListener('blur',function(){
          stepCursor=-1;
          try{
            if(chart.setActiveElements)chart.setActiveElements([]);
            if(chart.tooltip&&chart.tooltip.setActiveElements)chart.tooltip.setActiveElements([],{x:0,y:0});
            if(chart.update)chart.update('none');
            showChartKbdBadge(cv,'');
          }catch(e){}
        });
      }
    }catch(e){}
  }
  function describeSvgMark(m,idx){
    var al=m.getAttribute('aria-label')||m.getAttribute('data-label')||m.getAttribute('data-name')||m.getAttribute('data-title');
    var val=m.getAttribute('data-value')||m.getAttribute('data-val')||m.getAttribute('data-y');
    if(al&&val)return [al,val].join(': ');
    if(al)return al;
    var tEl=m.querySelector('title');
    if(tEl&&tEl.textContent)return tEl.textContent.trim();
    if(m.__data__&&typeof m.__data__==='object'){
      var d=(m.__data__.data&&typeof m.__data__.data==='object')?m.__data__.data:m.__data__;
      var nm=d.name||d.label||d.title||d.id||d.category||d.item||d.food||d.country||d.state||d.group||'';
      var v=d.value!==undefined?d.value:(d.y!==undefined&&typeof d.y!=='object'?d.y:'');
      var kvs=[];
      var skipKey=/^(?:name|label|title|id|category|item|food|country|state|group|x0|x1|y0|y1|vx|vy|fx|fy|index|depth|height|r|color|fill|stroke)$/;
      Object.keys(d).forEach(function(k){
        if(skipKey.test(k)||kvs.length>=4)return;
        var kv=d[k];
        if(typeof kv==='number'||(typeof kv==='string'&&kv.length<=32)){
          kvs.push([k,kv].join(': '));
        }
      });
      if(nm&&kvs.length)return [nm,kvs.join(', ')].join(' — ');
      if(nm&&v!=='')return [nm,v].join(': ');
      if(kvs.length)return kvs.join(', ');
      if(nm)return String(nm);
      if(v!=='')return ['Point '+(idx+1),v].join(': ');
    }
    var pG=m.closest('g');
    if(pG){
      var txt=(pG.textContent||'').trim().replace(/\s+/g,' ');
      if(txt&&txt.length<=80)return txt;
    }
    return ['Data point',idx+1].join(' ');
  }
  function collectSvgMarks(svg){
    return Array.from(svg.querySelectorAll('circle, rect, path, polygon, g[data-label], g[data-value]')).filter(function(el){
      if(el.tagName==='RECT'&&(el.getAttribute('width')==='100%'||parseFloat(el.getAttribute('width')||'0')>450))return false;
      if(el.hasAttribute('data-label')||el.hasAttribute('data-value')||el.hasAttribute('aria-label')||el.querySelector('title'))return true;
      if(el.__data__!==undefined||el.__on!==undefined)return true;
      var cs=window.getComputedStyle?window.getComputedStyle(el):null;
      return cs&&cs.cursor==='pointer';
    });
  }
  function hookSvgCharts(){
    try{
      document.querySelectorAll('svg').forEach(function(svg){
        if(svg.closest('button, a, .lumi-icon, .lumi-pullquote-mark'))return;
        var vb=svg.getAttribute('viewBox');
        var w=svg.clientWidth||parseFloat(svg.getAttribute('width')||'0');
        if(w>0&&w<64&&!vb)return;
        var marks=collectSvgMarks(svg);
        if(marks.length<2)return;
        svg.setAttribute('role','application');
        svg.setAttribute('aria-roledescription','interactive chart');
        if(!svg.hasAttribute('tabindex'))svg.setAttribute('tabindex','0');
        var curLbl=svg.getAttribute('aria-label')||'';
        if(!curLbl){
          var card=svg.closest('[class*="lumi-card"], section, .widget-container, body');
          var hdr=card?card.querySelector('.lumi-chart-title, h1, h2, h3, h4'):null;
          var hTxt=hdr?(hdr.textContent||'').trim():'Interactive chart';
          var sample=marks.slice(0,6).map(function(m,i){return describeSvgMark(m,i);}).join(', ');
          svg.setAttribute('aria-label',hTxt+'. '+(sample?(sample+'.'):'')+kChartKbdHint);
        }else if(!/arrow keys/i.test(curLbl)){
          svg.setAttribute('aria-label',curLbl.replace(/\.\s*$/,'')+'.'+kChartKbdHint);
        }
        if(!svg.dataset.lumiSvgKeyBound){
          svg.dataset.lumiSvgKeyBound='1';
          var activeMarkIdx=-1;
          var prevMark=null;
          var clearMark=function(){
            if(prevMark){
              prevMark.style.outline='';
              try{prevMark.dispatchEvent(new MouseEvent('mouseout',{bubbles:true}));prevMark.dispatchEvent(new MouseEvent('mouseleave',{bubbles:true}));}catch(e){}
              prevMark=null;
            }
            showChartKbdBadge(svg,'');
          };
          svg.addEventListener('keydown',function(ev){
            if(ev.defaultPrevented)return;
            if(ev.key==='Escape'){activeMarkIdx=-1;clearMark();return;}
            if(ev.key!=='ArrowRight'&&ev.key!=='ArrowLeft'&&ev.key!=='ArrowDown'&&ev.key!=='ArrowUp'&&ev.key!=='Home'&&ev.key!=='End')return;
            var curMarks=collectSvgMarks(svg);
            if(!curMarks.length)return;
            ev.preventDefault();
            clearMark();
            if(ev.key==='ArrowRight'||ev.key==='ArrowDown')activeMarkIdx=(activeMarkIdx+1)%curMarks.length;
            else if(ev.key==='ArrowLeft'||ev.key==='ArrowUp')activeMarkIdx=activeMarkIdx<=0?(curMarks.length-1):(activeMarkIdx-1);
            else if(ev.key==='Home')activeMarkIdx=0;
            else if(ev.key==='End')activeMarkIdx=curMarks.length-1;
            var target=curMarks[activeMarkIdx];
            if(!target)return;
            prevMark=target;
            target.style.outline='2px solid var(--primary, #3186ff)';
            try{
              var r=target.getBoundingClientRect();
              var mOpts={bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2};
              target.dispatchEvent(new MouseEvent('mouseenter',mOpts));
              target.dispatchEvent(new MouseEvent('mouseover',mOpts));
              target.dispatchEvent(new MouseEvent('mousemove',mOpts));
            }catch(e){}
            var desc=describeSvgMark(target,activeMarkIdx);
            try{
              var domTts=document.querySelectorAll('.tooltip, [class*="tooltip"], #tooltip');
              for(var ti=0;ti<domTts.length;ti++){
                var ttEl=domTts[ti];
                var ttCs=window.getComputedStyle?window.getComputedStyle(ttEl):null;
                if(ttCs&&ttCs.display!=='none'&&ttCs.visibility!=='hidden'&&parseFloat(ttCs.opacity||'1')>0){
                  var ttTxt=(ttEl.textContent||'').trim().replace(/\s+/g,' ');
                  if(ttTxt&&ttTxt.length<=160){desc=ttTxt;break;}
                }
              }
            }catch(e){}
            announceChartMsg(desc+' ('+(activeMarkIdx+1)+' of '+curMarks.length+')');
            showChartKbdBadge(svg,desc);
          });
          svg.addEventListener('blur',function(){activeMarkIdx=-1;clearMark();});
        }
      });
    }catch(e){}
  }
  function wrapChartClass(C){
    if(!C)return C;
    if(!C.__lumiA11yHooked&&C.prototype&&C.prototype.update){
      var origUpdate=C.prototype.update;
      C.prototype.update=function(){
        var res=origUpdate.apply(this,arguments);
        summarizeChart(this);
        return res;
      };
      C.__lumiA11yHooked=true;
    }
    return C;
  }
  try{
    var curChart=wrapChartClass(window.Chart);
    if(!window.__lumiChartPropHooked){
      window.__lumiChartPropHooked=true;
      Object.defineProperty(window,'Chart',{
        configurable:true,
        enumerable:true,
        get:function(){return curChart;},
        set:function(v){curChart=wrapChartClass(v);}
      });
    }
  }catch(e){}
  function hookChartJs(){
    try{
      getOrCreateChartLive();
      document.querySelectorAll('.lumi-chart-legend, [class*="chart-legend"]').forEach(function(el){
        el.setAttribute('aria-hidden','true');
      });
      document.querySelectorAll('.lumi-chart-title').forEach(function(el){
        if(!/^H[1-6]$/.test(el.tagName)&&!el.hasAttribute('role')){
          el.setAttribute('role','heading');
          el.setAttribute('aria-level','3');
        }
      });
      if(window.Chart){
        wrapChartClass(window.Chart);
        if(window.Chart.instances){
          Object.values(window.Chart.instances).forEach(summarizeChart);
        }
        document.querySelectorAll('can'+'vas').forEach(function(cv){
          var inst=(window.Chart.getChart&&window.Chart.getChart(cv))||cv.__chartjs__||cv.$chartjs;
          if(inst)summarizeChart(inst);
        });
      }
      hookSvgCharts();
    }catch(e){}
  }
  function all(){
    syncSliders();
    fixDeleteButtons();
    fixFormGroups();
    syncSelectableButtons();
    syncSortableTables();
    hookChartJs();
  }
  if(typeof MutationObserver==='function'&&document.documentElement){
    new MutationObserver(function(){
      if(isSyncingA11y)return;
      syncSelectableButtons();
      syncSliders();
    }).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['class','style','value']});
  }
  window.addEventListener('message',function(e){
    var d=e&&e.data;
    if(d&&(d.type==='SUPPLEMENTAL_DATA_UPDATE'||d.type==='RESTORE_STATE')){
      all();
      setTimeout(all,0);
      setTimeout(all,50);
    }
  });
  document.addEventListener('focusin',function(e){
    var t=e&&e.target;
    if(t&&(t.tagName===('CAN'+'VAS')||t.tagName==='SVG'||t.tagName==='BUTTON')){
      hookChartJs();
      syncSelectableButtons();
    }
  });
  document.addEventListener('click',function(e){
    var btn=e.target&&e.target.closest?e.target.closest('button'):null;
    if(!btn)return;
    var txt=(btn.textContent||'').trim();
    var isAdd=/^\+|^\+?\s*add\b/i.test(txt)||/\badd\b/i.test(btn.getAttribute('aria-label')||'');
    var preInputs=isAdd?new Set(document.querySelectorAll('input:not([type="hidden"]), select, textarea')):null;
    var wasSelectable=isSelectableBtn(btn)||btn.getAttribute('role')==='radio'||btn.getAttribute('role')==='tab';
    var prevPressed=btn.getAttribute('aria-pressed');
    var prevAria=[prevPressed,btn.getAttribute('aria-checked'),btn.getAttribute('aria-selected')].join('|');
    setTimeout(function(){
      if(wasSelectable&&btn.isConnected){
        var sibs=getGroupButtons(btn);
        var sig=detectVisualActiveInGroup(sibs);
        var curAria=[btn.getAttribute('aria-pressed'),btn.getAttribute('aria-checked'),btn.getAttribute('aria-selected')].join('|');
        var authorUpdatedAria=(curAria!==prevAria);
        if(sig.hasSignal||authorUpdatedAria){
          sibs.forEach(function(s){if(s.dataset)delete s.dataset.lumiClickedActive;});
        }else if(sibs.length>=2){
          sibs.forEach(function(s){
            if(!s.dataset)return;
            s.dataset.lumiClickedActive=(s===btn)?'1':'0';
          });
        }else{
          btn.dataset.lumiClickedActive=(prevPressed==='true')?'0':'1';
        }
      }
      fixDeleteButtons();
      fixFormGroups();
      syncSelectableButtons();
      syncSortableTables();
      hookChartJs();
      if(preInputs){
        var detached=0;
        preInputs.forEach(function(el){if(!el.isConnected)detached++;});
        var allNow=document.querySelectorAll('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
        var fresh=[];
        for(var i=0;i<allNow.length;i++){
          if(!preInputs.has(allNow[i]))fresh.push(allNow[i]);
        }
        if(fresh.length>detached&&fresh[detached])fresh[detached].focus();
      }
    },0);
  },true);
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',function(){all();setTimeout(all,0);setTimeout(all,250);setTimeout(all,800);});
  }else{
    all();
    setTimeout(all,0);
    setTimeout(all,250);
    setTimeout(all,800);
  }
  window.addEventListener('load',function(){all();setTimeout(all,250);setTimeout(all,800);});
})();