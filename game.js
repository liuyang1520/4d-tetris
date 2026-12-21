'use strict'

;(() => {
  const {Game,axes,moves,cells,height}=Hyperfall
  const $=id=>document.getElementById(id)
  const dialog=$('dialog')
  const get=key=>{try{return localStorage.getItem('hyperfall.'+key)}catch{return null}}
  const set=(key,value)=>{try{localStorage.setItem('hyperfall.'+key,value)}catch{}}
  let game=new Game(),best=Number(get('best.center'))||0,muted=get('muted')==='1'
  let started=false,mode='',audio,fallAt=0,remaining,rendering=false
  const keys=new Map(), held=new Map()

  // Guided play uses the same movement and scoring engine on a temporary board.
  const lessons=[
    ['r','Press R to spread the cyan piece','Time is frozen. Each well is a slice of one board. Watch the two ends of the piece move into the side wells.'],
    ['r','Press R again to bring it together','The dashed links join one piece across W. Turning again puts it back in the middle, ready to fill two gaps.'],
    [' ','Press Space to clear two W lines','The outline shows the landing. Two of its cubes match occupied spots in both side wells at floor level. Space locks it there.'],
    ['q','Two W lines cleared! Press Q','Move the gold piece into the left well. Every new piece needs space at the top of the middle well. E moves back to the right.'],
    ['ArrowRight','Move right once with →','Look at the left grid. Its back row has two occupied cells and three gaps. Line up the gold piece with those gaps.'],
    ['ArrowUp','Move toward the back with ↑','The grid shows the board from above. Numbers are stack heights. Follow the white outline up one row.'],
    ['ArrowUp','Press ↑ once more','Reach the top row of the grid. The three outlined squares should now sit beside the two purple stacks.'],
    ['Shift','Tap Shift to lower the piece','A soft drop moves one step at a time. In a live game you can hold Shift and still steer as the piece falls.'],
    [' ','Press Space to finish the row','The landing outline fills all three gaps. The two purple cubes and three gold cubes will clear together.'],
    [null,'Three lines cleared!','You cleared two lines across wells and one inside a well. In a live game, watch the outline and keep the center entrance clear.']
  ]
  let practice=null, helpReturn=''
  function lessonStep() {
    const [key,title,hint]=lessons[practice.step]
    $('progress').textContent=key?'Practice · '+(practice.step+1)+' of '+(lessons.length-1):'Practice complete'
    $('task').textContent=title
    $('hint').textContent=hint
    $('leave').textContent=key?'Exit practice':practice.run.over?'Done':started?'Back to game':'Play now'
    $('leave').classList.toggle('done',!key)
    for(const [k,btn] of keys) btn.classList.toggle('target',k===key)
  }
  function startPractice() {
    const saved=remaining
    close()
    if(!practice) practice={run:game,saved,returnTo:helpReturn}
    game=new Game()
    practice.step=0
    document.body.classList.add('practicing')
    $('lesson').hidden=false
    $('notice').classList.remove('show')
    Scene.reset()
    lessonStep()
    Scene.resize(game)
  }
  function endPractice() {
    if(!practice) return
    releaseAll()
    const {run,saved,returnTo}=practice
    game=run
    practice=null
    document.body.classList.remove('practicing')
    $('lesson').hidden=true
    for(const btn of keys.values()) btn.classList.remove('target')
    $('notice').classList.remove('show')
    Scene.reset()
    stats()
    Scene.resize(game)
    if(started) fallAt=performance.now()+saved
    if(returnTo) show(returnTo)
  }
  $('leave').onclick=endPractice
  function rehearse(key) {
    const expected=lessons[practice.step][0]
    if(!expected) return
    if(key!==expected) {
      notify('Try the highlighted key')
      return
    }
    $('notice').classList.remove('show')
    if(key===' ') lock()
    else {
      if(key==='r') game.turn(key)
      else game.tryMove(key==='Shift'?[0,-1,0,0]:moves[key])
      sound([440,660],.09)
      render()
    }
    practice.step++
    lessonStep()
  }

  function setMute(value) {
    muted=value
    const label=muted?'Enable sound':'Mute sound'
    $('sound').setAttribute('aria-label',label)
    $('sound').setAttribute('aria-pressed',String(muted))
    $('sound').title=label+' (M)'
  }
  function sound(frequencies,length=.085,volume=.035) {
    if(muted||!window.AudioContext) return
    try { audio??=new AudioContext() } catch { return }
    if(audio.state==='suspended') audio.resume()
    frequencies.forEach((hz,i)=>{
      const o=audio.createOscillator(),g=audio.createGain()
      const start=audio.currentTime+.065*i
      o.type='sine'
      o.frequency.setValueAtTime(hz,start)
      g.gain.setValueAtTime(.001,start)
      g.gain.linearRampToValueAtTime(volume,start+.008)
      g.gain.exponentialRampToValueAtTime(.0001,start+length)
      o.connect(g).connect(audio.destination)
      o.start(start);o.stop(start+length)
    })
  }

  // Compact, tabular arcade numerals in a 16 x 21 grid.
  const digits=[
    'M4 0H12Q16 0 16 4V17Q16 21 12 21H4Q0 21 0 17V4Q0 0 4 0 M5 3.5Q4 3.5 4 5V16Q4 17.5 5 17.5H11Q12 17.5 12 16V5Q12 3.5 11 3.5Z',
    'M3 4L8 0H12V21H8V5L3 8Z',
    'M0 6V4Q0 0 4 0H12Q16 0 16 4V8Q16 11 12 12L5 14Q4 14.3 4 15.5V17.5H16V21H0V15Q0 12 3 11L11 8.6Q12 8.3 12 7V4.5Q12 3.5 11 3.5H5Q4 3.5 4 5V6Z',
    'M0 0H12Q16 0 16 4V8L13.5 10L16 12V17Q16 21 12 21H0V17.5H11Q12 17.5 12 16.5V13Q12 12 11 12H3V8.5H11Q12 8.5 12 7.5V4.5Q12 3.5 11 3.5H0Z',
    'M9 0H14V12H16V15.5H14V21H10V15.5H0V12Z M10 5L5 12H10Z',
    'M0 0H16V3.5H4V8H12Q16 8 16 12V17Q16 21 12 21H0V17.5H11Q12 17.5 12 16.5V12.5Q12 11.5 11 11.5H0Z',
    'M15 0V3.5H5Q4 3.5 4 5V8H12Q16 8 16 12V17Q16 21 12 21H4Q0 21 0 17V4Q0 0 4 0Z M4 11.5V16Q4 17.5 5 17.5H11Q12 17.5 12 16V13Q12 11.5 11 11.5Z',
    'M0 0H16V4L7 21H2.5L12 3.5H0Z',
    'M4 0H12Q16 0 16 4V8L14 10L16 12V17Q16 21 12 21H4Q0 21 0 17V12L2 10L0 8V4Q0 0 4 0 M5 3.5Q4 3.5 4 5V7Q4 8.5 5 8.5H11Q12 8.5 12 7V5Q12 3.5 11 3.5Z M5 12Q4 12 4 13V16Q4 17.5 5 17.5H11Q12 17.5 12 16V13Q12 12 11 12Z'
  ]
  function number(id,value,n=2) {
    const label=String(value).padStart(n,'0'), el=$(id)
    el.setAttribute('aria-label',label)
    el.innerHTML=[...label].map(d=>'<svg class="digit" viewBox="0 0 16 21" aria-hidden="true" style="transform:rotate('+(d==='9'?180:0)+'deg)"><path fill="currentColor" fill-rule="evenodd" d="'+digits[d==='9'?6:d]+'"/></svg>').join('')
  }
  function stats() {
    if(game.score>best){best=game.score;set('best.center',best)}
    number('score',game.score,6);number('best',best,6)
    number('lines',game.lines);number('level',game.level)
    $('meter').innerHTML=Array.from({length:8},(_,i)=>'<i class="'+(i<game.lines%8?'on':'')+'"></i>').join('')
    $('meter').title=(8-game.lines%8)+' lines to next level'
  }
  function notify(msg) {
    const el=$('notice')
    el.textContent=msg
    el.classList.remove('show')
    void el.offsetWidth
    el.classList.add('show')
  }
  function render() {
    if (rendering) return
    rendering=true
    requestAnimationFrame(function frame(now){
      rendering=Scene.draw(game,now)
      if(rendering) requestAnimationFrame(frame)
    })
  }
  function lock() {
    const score=game.score
    const landed=cells(game.landing()).map(p=>({p,color:game.piece.color}))
    const waves=game.lock()
    Scene.burst(waves.length?waves.flatMap(w=>w.removed):landed)
    if(!practice) stats()
    Scene.preview(game.next)
    if (waves.length) {
      const count=waves.reduce((sum,v)=>sum+v.count,0)
      const line=waves.some(v=>v.cross)?'W clear':'Line clear'
      notify((waves.length>1?'Chain ×'+waves.length:line+(count>1?' ×'+count:''))+'  +'+(game.score-score))
      sound([440,554,659,880],.24,.058)
    } else {
      sound([150,95],.16,.08)
      if(!game.over && game.landing().at[1]>=height-4) notify('Center high · Try Q or E')
    }
    fallAt=performance.now()+game.delay
    if(game.over) show('over')
    render()
  }
  function step(manual) {
    if(game.tryMove([0,-1,0,0])) {
      if(manual) {game.score++;stats()}
      fallAt=performance.now()+game.delay
      render()
    } else lock()
  }
  function act(key) {
    if(mode||game.over) return
    if(practice) return rehearse(key)
    if(!started){started=true;fallAt=performance.now()+game.delay}
    if(key===' ') return lock()
    if(key==='Shift') return step(true)
    const ok=moves[key]?game.tryMove(moves[key]):game.turn(key)
    if(!ok) {sound([100]);return}
    if(key==='q'||key==='e') sound(key==='q'?[494,330]:[330,494],.14)
    else if(axes[key]) sound(key==='r'?[440,660,880]:[523,660],.1)
    else sound([360],.055,.02)
    render()
  }
  function press(key) {
    if(held.has(key)||mode) return
    held.set(key,performance.now()+(key==='Shift'?135:270))
    keys.get(key).classList.add('lit')
    act(key)
  }
  function release(key) {
    held.delete(key);keys.get(key)?.classList.remove('lit')
  }
  function releaseAll(){for(const k of held.keys()) release(k)}
  setInterval(()=>{
    if(practice||!started||mode||game.over) return
    const now=performance.now()
    for (const [key,due] of held) if(now>=due&&(key==='Shift'||key.startsWith('Arrow'))) {
      held.set(key,now+(key==='Shift'?83:120));act(key)
    }
    if(now>=fallAt) step(false)
  },25)
  function close() {
    if (started) fallAt=performance.now()+remaining
    dialog.close()
    mode=''
    document.activeElement?.blur()
  }
  function restart() {
    close();game=new Game();started=false
    Scene.reset();stats();Scene.resize(game)
    $('notice').classList.remove('show')
    sound([330,440,660],.2)
  }
  function show(type,fromPause=false) {
    if(mode) return
    releaseAll()
    remaining=Math.max(0,fallAt-performance.now())
    mode=type
    const guide=type==='help'
    dialog.classList.toggle('guide',guide)
    $('guide').hidden=!guide
    $('message').hidden=guide
    $('guideLink').hidden=type!=='pause'&&type!=='over'
    $('guideLink').onclick=()=>openGuide(type)
    const legacy=Number(get('best'))
    $('legacy').hidden=!legacy
    if(legacy) $('legacy').textContent='Your best under the previous automatic well-switching rules was '+legacy.toLocaleString()+'. The current best tracks center-entry games separately.'
    const options={
      help:['How to play','',practice?'Restart practice':'Guided practice',helpReturn||practice?'Back':started?'Resume':'Close'],
      pause:['Paused','Your board is frozen. Resume when you’re ready.','Resume','Restart'],
      restart:['Restart game?','Your current run will end. Your best score will be saved.','Restart','Cancel'],
      over:['Game over','The middle entrance is blocked. Use Q and E to move pieces into the side wells before the center fills.<br><br><b>'+game.score+' points &nbsp; · &nbsp; '+game.lines+' lines &nbsp; · &nbsp; Level '+game.level+'</b>','Play again','']
    }
    const [heading,body,primary,secondary]=options[type]
    $('heading').textContent=heading
    $('message').innerHTML=body
    $('accept').textContent=primary
    $('cancel').hidden=!secondary
    $('cancel').textContent=secondary
    $('accept').onclick=guide?startPractice:type==='over'||type==='restart'?restart:close
    $('cancel').onclick=()=>{
      close()
      if (guide&&helpReturn) show(helpReturn)
      else if (type==='pause') show('restart',true)
      else if(fromPause) show('pause')
    }
    function dismiss() {
      if (type==='over') return
      if (fromPause||guide) $('cancel').click()
      else close()
    }
    dialog.oncancel=e=>{e.preventDefault();dismiss()}
    dialog.onclick=e=>{if(e.target===dialog)dismiss()}
    dialog.showModal()
    if(guide) $('guide').scrollTop=0
    $('accept').focus({preventScroll:true})
  }
  $('pause').onclick=()=>show('pause')
  function openGuide(origin='') {
    helpReturn=origin
    if(origin) close()
    show('help')
  }
  $('help').onclick=()=>openGuide()
  $('restart').onclick=()=>show('restart')
  $('maps').onclick=()=>{
    const btn=$('maps')
    const visible=btn.getAttribute('aria-pressed')!=='true'
    const label=visible?'Hide overhead grids':'Show overhead grids'
    btn.setAttribute('aria-pressed',String(visible))
    btn.setAttribute('aria-label',label)
    btn.title=label+' (V)'
    Scene.resize(game)
  }
  $('sound').onclick=()=>{setMute(!muted);set('muted',+muted);sound([494,660],.18)}
  const groups=[
    ['Move',['ArrowLeft','ArrowUp','ArrowDown','ArrowRight']],
    ['Shift W',['q','e']],['Rotate',['x','y','z']],['4D turn',['r']],['Soft drop',['Shift']],['Hard drop',[' ']]
  ]
  const arrows={ArrowLeft:180,ArrowRight:0,ArrowUp:-90,ArrowDown:90}
  for(const [label,bindings] of groups){
    const group=document.createElement('div')
    group.className='group'
    const row=document.createElement('div')
    row.className='keys'
    group.append(row,label)
    for(const key of bindings) {
      const button=document.createElement('button')
      const display=key===' '?'Space':key.length===1?key.toUpperCase():key
      button.title=label+' ('+display+')'
      button.setAttribute('aria-label',button.title)
      if(key in arrows) button.innerHTML='<svg viewBox="0 0 24 24" style="transform:rotate('+arrows[key]+'deg)"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>'
      else button.textContent=display
      if(key==='Shift'||key===' ') button.className=key===' '?'space':'wide'
      button.onpointerdown=e=>{
        if(e.button!==0) return
        button.setPointerCapture(e.pointerId)
        press(key)
      }
      button.onpointerup=button.onlostpointercapture=button.onpointercancel=()=>release(key)
      button.onclick=e=>{if(e.detail===0)act(key)}
      keys.set(key,button)
      row.append(button)
    }
    $('controls').append(group)
  }
  Array.from($('slices').children).forEach((el,i)=>{
    el.onclick=()=>{
      const diff=i-game.piece.at[3]
      for(let step=0;step<(practice?Math.min(1,Math.abs(diff)):Math.abs(diff));step++) act(diff>0?'e':'q')
    }
  })
  function normalize(e) {return e.key.length===1?e.key.toLowerCase():e.key}
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey) return
    const key=normalize(e)
    if(mode) {
      // Repeated hard drops must not activate the game-over button.
      if(mode==='over'&&key===' ') e.preventDefault()
      if(!e.repeat&&key==='p'&&mode==='pause') close()
      if(!e.repeat&&key==='h') {
        if(mode==='help') $('cancel').click()
        else if(mode==='pause'||mode==='over') openGuide(mode)
      }
      return
    }
    if(practice&&(key==='Escape'||key==='p')) {
      e.preventDefault()
      if(!e.repeat) endPractice()
      return
    }
    if(key===' '&&e.target.matches('button:focus-visible')&&!held.size) return
    if(keys.has(key)) {
      e.preventDefault()
      if(!e.repeat) press(key)
    } else if (!e.repeat) {
      if(key==='p'||key==='Escape'){e.preventDefault();show('pause')}
      if(key==='h')openGuide()
      if(key==='m')$('sound').click()
      if(!practice&&key==='v')$('maps').click()
    }
  })
  window.addEventListener('keyup',e=>release(normalize(e)))
  window.addEventListener('blur',releaseAll)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&started&&!mode&&!practice)show('pause')
  })
  document.addEventListener('click',e=>{if(e.detail>0)e.target.closest('button')?.blur()})
  if (window.ResizeObserver) {
    new ResizeObserver(()=>Scene.resize(game)).observe($('arena'))
  } else {
    window.addEventListener('resize',()=>Scene.resize(game))
  }
  setMute(muted);stats();Scene.resize(game)
})()
