'use strict'

const Scene = (() => {
  const {size:N,height:H,cells,blockId} = Hyperfall
  const $=id=>document.getElementById(id)
  const accents=[[171,126,255],[70,235,255],[255,109,190]]
  // top, front, side, shadow, edge
  const palette={
    aqua:['#8efaff','#0ad9f8','#1399ef','#034da1','#bfffff'],
    purple:['#cdacff','#9f64ff','#7635fa','#4514ae','#edd2ff'],
    pink:['#ffb0dd','#fe57af','#e42b88','#930f60','#ffe2f2'],
    blue:['#97c6ff','#438aff','#3954f9','#1a299b','#d3ecff'],
    gold:['#ffe694','#ffb236','#ff791d','#b43d08','#fff0ba'],
    mint:['#a1ffdf','#29eab3','#05b599','#006778','#d0ffef'],
    rose:['#ffae98','#ff6259','#ee3355','#ae1537','#ffe2d5']
  }
  const alpha=(color,a)=>'rgba('+color.join(',')+','+a+')'
  const dpr=()=>Math.min(2.5,window.devicePixelRatio||1)
  function fit(el) {
    const {width:w,height:h}=el.getBoundingClientRect()
    el.width=Math.round(w*dpr())
    el.height=Math.round(h*dpr())
    const ctx=el.getContext('2d')
    ctx.scale(dpr(),dpr())
    ctx.lineJoin=ctx.lineCap='round'
    return {ctx,w,h}
  }
  function path(ctx,pts,fill,stroke,width=1) {
    ctx.beginPath()
    for(const p of pts) ctx.lineTo(...p)
    if(fill) {ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
    if(stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function gradient(ctx,a,b,...colors) {
    const g=ctx.createLinearGradient(...a,...b)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    return g
  }
  function glow(ctx,[x,y],rx,ry,color) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(rx,ry)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(1,color.startsWith('rgba')?color.replace(/,[^,]+\)$/,',0)'):color.slice(0,7)+'00')
    ctx.fillStyle=g
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  function spark(ctx,[x,y],r,c) {
    glow(ctx,[x,y],r*2,r*2,alpha(c,.36))
    glow(ctx,[x,y],r*3,r*.34,alpha(c,.85))
    glow(ctx,[x,y],r*.35,r*1.7,alpha(c,.9))
    glow(ctx,[x,y],r*.6,r*.6,'#ffffff')
  }
  function backdrop() {
    const {ctx:c,w,h}=fit($('space'))
    let seed=71511
    function random() {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    }
    c.fillStyle=gradient(c,[0,0],[0,h],'#080a19','#0b0d24','#060818')
    c.fillRect(0,0,w,h)
    c.globalCompositeOperation='screen'
    glow(c,[w*.02,h*.52],w*.48,h*.6,'#21114e8c')
    glow(c,[w*.98,h*.5],w*.45,h*.57,'#2c10476b')
    glow(c,[w*.5,h*.51],w*.35,h*.63,'#04244863')
    for(let i=0;i<w*h/730;i++) {
      const x=random()*w,y=random()*h,r=.25+random()**4*.96
      const color=random()>.6?[160,132,255]:[178,208,255]
      c.fillStyle=alpha(color,.15+random()*.56)
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
      if (r>1.08) glow(c,[x,y],r*4,r*4,alpha(color,.26))
      if (random()<.012) spark(c,[x,y],1+random()*2,color)
    }
    // A receding grid joins the slice platforms.
    c.save()
    c.translate(w/2,h*.61)
    const lines=gradient(c,[0,0],[0,h*.32],'#716bf000','#737cff29','#737cff00')
    const spacing=Math.max(38,w/24)
    for(let i=-38;i<=38;i++) path(c,[[i*spacing*.56,0],[i*spacing*2,h*.35]],null,lines,.85)
    for(let t=1;t<=14;t++) {
      const y=h*(.004*t+.0017*t*t)
      path(c,[[-w,y],[w,y]],null,lines,.85)
    }
    c.restore()
  }
  const cos=.8,sin=.6,tilt=.4,rise=.89
  const breadth=N*(cos+sin), tall=H*rise+breadth*tilt
  function project(x,y,z) {
    return [(x-N/2)*cos-(z-N/2)*sin, (x*sin+z*cos)*tilt-y*rise]
  }
  function projection(u,center,bottom) {
    return (x,y,z)=>{
      const [a,b]=project(x,y,z)
      return [center+a*u,bottom+b*u]
    }
  }
  function cube(ctx,p,u,x,y,z,color,mode) {
    const [top,front,side,dark,rim]=palette[color]
    const inset=.014
    const a=x+inset,b=y+inset,c=z+inset,d=x+1-inset,e=y+1-inset,f=z+1-inset
    const up=p(a,e,c),left=p(a,e,f),right=p(d,e,c),mid=p(d,e,f)
    const low=p(d,b,f),ll=p(a,b,f),lr=p(d,b,c)
    const faces=[[left,mid,low,ll],[mid,right,lr,low],[up,right,mid,left]]
    if(mode==='ghost') {
      for (const face of faces) path(ctx,face,front+'36',top+'ea',1.2)
      return
    }
    const lit=mode==='live'
    const fills=[
      gradient(ctx,left,low,front,front,side),
      gradient(ctx,right,low,side,side,dark),
      gradient(ctx,up,mid,top,top,front)
    ]
    faces.forEach((face,i)=>{
      path(ctx,face,fills[i],dark+'db',Math.max(.6,u*.028))
      const middle=face.reduce(([x,y],[a,b])=>[x+a/4,y+b/4],[0,0])
      const edge=face.map(pt=>pt.map((v,j)=>v*.95+middle[j]*.05))
      path(ctx,edge,'#ffffff02',rim+(i===2?'ac':i===1?'4a':'70'),Math.max(.48,u*.022))
    })
    path(ctx,[left,mid,right],null,rim,Math.max(.85,u*.038))
    path(ctx,[mid,low],null,rim+'ab',Math.max(.6,u*.025))
    path(ctx,[left,up,right],null,rim+'c0',Math.max(.6,u*.022))
    if(lit) {
      path(ctx,[left,up,right,lr,low,ll,left],null,rim+'c0',1.05)
      glow(ctx,mid,u*.13,u*.13,'#ffffff')
    }
  }
  const depth=({p:[x,y,z]})=>x*sin+z*cos+y*.5
  const ordered=(a,b)=>depth(a)-depth(b)
  function preview(piece) {
    const {ctx,w,h}=fit($('next'))
    const points=piece.offsets.flatMap(([x,y,z])=>[project(x,y+1,z),project(x+1,y,z+1),
      project(x,y,z+1),project(x+1,y,z)])
    const bounds=[0,1].map(i=>[Math.min(...points.map(pt=>pt[i])),Math.max(...points.map(pt=>pt[i]))])
    const [[l,r],[t,b]]=bounds
    const u=Math.min((w-4)/(r-l),(h-4)/(b-t))
    const p=projection(u,(w-(l+r)*u)/2,(h-(t+b)*u)/2)
    glow(ctx,[w/2,h/2],w*.65,h*.65,palette[piece.color][1]+'32')
    for (const {p:point} of piece.offsets.map(p=>({p})).sort(ordered))
      cube(ctx,p,u,...point.slice(0,3),piece.color)
  }

  function platform(ctx,p,u,c,active) {
    const tint=a=>alpha(c,a)
    const corners=(y,d)=>[p(-d,y,-d),p(N+d,y,-d),p(N+d,y,N+d),p(-d,y,N+d)]
    glow(ctx,p(2.5,-.46,2.5),u*5.45,u*1.94,tint(active?.39:.27))
    for (const [y,d,fill,edge,width] of [
      [-.46,.12,'#080b1e',tint(.35),.8],
      [-.36,.2,'#12162c',tint(.27),1],
      [-.26,.2,tint(.58),tint(.99),1.5],
      [-.2,.22,'#151933',tint(.46),1],
      [-.08,.22,'#20233d',tint(.65),1],
      [0,.16,'#101327',tint(.9),1.2],
      [.005,0,tint(.13),tint(.76),1.1]
    ]) path(ctx,corners(y,d),fill,edge,width)
    for(let i=1;i<N;i++){
      path(ctx,[p(i,0,0),p(i,0,N)],null,tint(.48))
      path(ctx,[p(0,0,i),p(N,0,i)],null,tint(.48))
    }
    ctx.save()
    ctx.shadowBlur=8;ctx.shadowColor=tint(1)
    for(const flip of [false,true]){
      const edge=k=>flip?p(N+.207,-.235,k):p(k,-.235,N+.207)
      for (const [a,b] of [[.05,.48],[1.28,3.72],[4.52,4.95]]) {
        path(ctx,[edge(a),edge(b)],null,tint(1),Math.max(2,u*.083))
        path(ctx,[edge(a),edge(b)],null,'#ffffffc4',1)
      }
    }
    ctx.restore()
  }

  function chamber(ctx,p,u,c,active) {
    const tint=a=>alpha(c,a)
    const base=p(0,0,0), cap=p(0,H,0)
    const fill=gradient(ctx,cap,base,tint(.055),tint(.023),tint(.12))
    for (const flip of [false,true]) {
      const pos=(a,y)=>flip?p(a,y,0):p(0,y,a)
      path(ctx,[pos(0,0),pos(N,0),pos(N,H),pos(0,H)],fill)
      const grid=tint(active?.21:.18)
      for(let i=1;i<N;i++) path(ctx,[pos(i,0),pos(i,H)],null,grid,.85)
      for(let i=1;i<H;i++) path(ctx,[pos(0,i),pos(N,i)],null,grid,.85)
    }
    path(ctx,[cap,base],null,tint(.32))
    for (const [x,z] of [[N,0],[0,N]]) {
      path(ctx,[p(x,0,z),p(x,H,z)],null,tint(.64),1.25)
      for(let i=1;i<H;i++) {
        const [px,py]=p(x,i,z)
        path(ctx,[[px,py],[px+(x===N?-3:3),py+1.1]],null,tint(.7),1)
      }
    }
    const rim=[cap,p(N,H,0),p(N,H,N),p(0,H,N)]
    ctx.save()
    ctx.shadowBlur=active?12:7
    ctx.shadowColor=tint(1)
    path(ctx,rim.concat([cap]),null,tint(active?.97:.76),1.4)
    ctx.restore()
    path(ctx,rim,tint(active?.065:.04))
    for(const point of rim) spark(ctx,point,u*.105,c)
  }
  let surface, layout, motion=[]
  function resize(game) {
    backdrop()
    surface=fit($('world'))
    const {w,h}=surface
    const mobile=w<=610
    const label=h<325?30:mobile?39:50
    const mapSize=Math.min(w*.264,h*.3,175)
    const mapVisible=mobile || $('lesson').hidden===false || $('maps').getAttribute('aria-pressed')==='true'
    const extra=mapVisible?mapSize+26:0
    const room=h-label-extra
    const u=Math.min((room*.917)/(tall+.6),w/(mobile?24.6:26.8),66)
    const spread=Math.min(w*.323,u*(mobile?8.25:9.65))
    const midY=room*.50
    layout=accents.map((c,i)=>{
      const center=w/2+(i-1)*spread
      const scale=u*(i===1?1:mobile?.93:.9)
      const base=midY+scale*(H*rise-breadth*tilt-.45)/2
      const tag=$('slices').children[i]
      tag.style.setProperty('--accent',c.join(' '))
      tag.style.left=center+'px'
      tag.style.top=Math.min(h-extra-label*.61,midY+scale*(tall+.45)/2+label*.65)+'px'
      return {p:projection(scale,center,base),u:scale,c,center,midY,
        map:mapVisible?{size:Math.min(mapSize,spread*.88),top:midY+(tall+.45)*u/2+label+15}:null}
    })
    preview(game.next)
    draw(game)
  }

  function drawMap(ctx,cx,map,c,game,ghost,i) {
    const {size,top}=map, unit=size/N
    const left=cx-size/2
    ctx.save()
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='600 '+Math.min(unit*.6,14)+'px system-ui'
    ctx.fillStyle='#0d1023'
    ctx.strokeStyle=alpha(c,.42)
    ctx.beginPath()
    ctx.roundRect(left-4,top-4,size+8,size+8,8)
    ctx.fill()
    ctx.stroke()
    for (let x=0;x<N;x++) for(let z=0;z<N;z++) {
      let y=H-1
      while(y>=0&&!game.board[blockId([x,y,z,i])]) y--
      const color=game.board[blockId([x,y,z,i])]
      const target=ghost.some(([gx,,gz,w])=>gx===x&&gz===z&&i===w)
      ctx.fillStyle=color?palette[color][2]+'bb':alpha(c,.12)
      if (target) ctx.fillStyle=palette[game.piece.color][1]+'ab'
      ctx.beginPath()
      ctx.roundRect(left+x*unit+1.5,top+z*unit+1.5,unit-3,unit-3,unit*.13)
      ctx.fill()
      if (target) {
        ctx.lineWidth=2
        ctx.strokeStyle='#fff'
        ctx.stroke()
      }
      ctx.fillStyle='#fff'
      if(color) ctx.fillText(String(y+1),left+(x+.5)*unit,top+(z+.52)*unit)
    }
    ctx.restore()
  }
  function draw(game,now=performance.now()) {
    const {ctx,w,h}=surface
    ctx.clearRect(0,0,w,h)
    const live=game.over?[]:cells(game.piece)
    const ghost=game.over?[]:cells(game.landing())
    layout.forEach(({p,u,c,center,midY,map},i)=>{
      if(map) drawMap(ctx,center,map,c,game,ghost,i)
      const active=live.some(coord=>coord[3]===i)
      $('slices').children[i].classList.toggle('active',active)
      glow(ctx,[center,midY+u],u*5,u*7,alpha(c,active?.08:.045))
      chamber(ctx,p,u,c,active)
      platform(ctx,p,u,c,active)
      const blocks=[]
      for(let y=0;y<H;y++) for(let x=0;x<N;x++) for(let z=0;z<N;z++) {
        const pos=[x,y,z,i],color=game.board[blockId(pos)]
        if (color) blocks.push({p:pos,color})
      }
      const color=game.piece.color
      const guide=live.filter(point=>point[3]===i)
      if (active) {
        const halo=palette[color][1]
        for (const [x,y,z] of guide)
          glow(ctx,p(x+.5,y+.5,z+.5),u*1.5,u*1.55,halo+'48')
        if(live[0][1]!==ghost[0][1]){
          const offsets=ghost.filter(point=>point[3]===i)
          for(const point of offsets) blocks.push({p:point,color,mode:'ghost'})
          const drop=live[0][1]-ghost[0][1]
          const pts=offsets.flatMap(([x,y,z])=>[p(x,y,z+1),p(x+1,y,z)])
          pts.sort((a,b)=>a[0]-b[0])
          ctx.save()
          ctx.setLineDash([3,5])
          for (const [x,y] of [pts[0],pts.at(-1)]) {
            path(ctx,[[x,y-rise*u*drop],[x,y]],null,halo+'96',1)
          }
          ctx.restore()
        }
      }
      blocks.sort((a,b)=>Number(!!a.mode)-Number(!!b.mode)||ordered(a,b))
      for(const {p:pos,color,mode} of blocks)
        cube(ctx,p,u,...pos.slice(0,3),color,mode)
      for (const {p:pos} of guide.map(p=>({p})).sort(ordered))
        cube(ctx,p,u,...pos.slice(0,3),color,'live')

      const front=p(N,H,N), foot=p(N,0,N)
      path(ctx,[front,foot],null,gradient(ctx,front,foot,alpha(c,.54),alpha(c,.12),alpha(c,.26)),1)
      for(const pt of [foot,p(0,0,N),p(N,0,0)]) spark(ctx,pt,u*.145,c)
      for(const particle of motion) {
        if(particle.pos[3]!==i) continue
        const t=(now-particle.time)/particle.duration
        if(t<0||t>=1) continue
        const [x,y,z]=particle.pos
        const [sx,sy]=p(x+.5,y+.5,z+.5)
        const dx=sx+particle.vx*u*t,dy=sy+(particle.vy*t+t*t)*u
        ctx.globalAlpha=1-t
        glow(ctx,[dx,dy],u*.26,u*.26,particle.color)
        ctx.fillStyle='white'
        ctx.fillRect(dx-1,dy-1,2,2)
        ctx.globalAlpha=1
      }
    })
    // Connect face-adjacent cubes that share X, Y and Z across slices.
    ctx.save()
    const hue=palette[game.piece.color][0]
    for (const [x,y,z,w] of live) {
      if (!live.some(([a,b,c,d])=>a===x&&b===y&&c===z&&d===w+1)) continue
      const from=layout[w],to=layout[w+1]
      const start=from.p(x+1,y+.5,z),end=to.p(x,y+.5,z+1)
      path(ctx,[start,end],null,hue+'29',4)
      ctx.setLineDash([5,4])
      path(ctx,[start,end],null,hue+'d4',1.4)
      ctx.setLineDash([])
      spark(ctx,start,3,accents[w])
      spark(ctx,end,3,accents[w+1])
    }
    ctx.restore()
    motion=motion.filter(a=>now-a.time<a.duration)
    return motion.length>0
  }
  function burst(removed) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const {p:pos,color} of removed)
      for(let i=0;i<6;i++) motion.push({pos,color:palette[color][1],vx:Math.random()*3-1.5,
        vy:-Math.random()*2.7,time:performance.now(),duration:340+Math.random()*300})
  }
  return {resize,preview,draw,burst,reset(){motion=[]}}
})()
