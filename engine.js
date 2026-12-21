'use strict'

// Coordinates are [x, y (height), z, w (slice)]. A turn swaps two axes
// and negates one, preserving distances in the four-dimensional lattice.
const Hyperfall = (() => {
  const size = 5, height = 10, slices = 3
  const shapes = [
    ['aqua', [-1,0,0],[0,0,0],[1,0,0],[0,1,0],[0,0,1]],
    ['gold', [-1,0,0],[0,0,0],[1,0,0],[-1,1,0]],
    ['pink', [0,0,0],[1,0,0],[0,0,1],[0,1,0]],
    ['purple', [-1,0,0],[0,0,0],[0,1,0],[1,1,0]],
    ['blue', [0,0,-1],[0,0,0],[0,0,1]],
    ['mint', [-1,0,0],[0,0,0],[0,0,1],[1,0,1]],
    ['rose', [0,0,0],[1,0,0],[0,1,0],[1,0,1]],
    ['aqua', [0,0,0],[1,0,0],[0,0,1],[1,0,1]],
    ['purple', [-1,0,0],[0,0,0],[1,0,0],[0,0,1]],
  ]
  const axes = {x:[1,2], y:[2,0], z:[0,1], r:[0,3]}
  const moves = {ArrowLeft:[-1,0,0,0],ArrowRight:[1,0,0,0],
    ArrowUp:[0,0,-1,0],ArrowDown:[0,0,1,0],q:[0,0,0,-1],e:[0,0,0,1]}
  const add = (a,b) => a.map((v,i) => v+b[i])
  const cells = (piece) => piece.offsets.map(p => add(p, piece.at))
  const blockId = ([x,y,z,w]) => ((w*height+y)*size+z)*size+x
  const inside = ([x,y,z,w]) => x>=0 && x<size && z>=0 && z<size && y>=0 && y<height && w>=0 && w<slices
  const pieceFor = index => ({
    color:shapes[index][0], at:[2,height-3,2,1],
    offsets:shapes[index].slice(1).map(p => [...p,0])
  })

  // Each string is a vertical column from the floor up.
  const opening = [
    [
      ['pp','p','','',''],
      ['ppp','pp','','aa','a'],
      ['p','','','a','aa'],
      ['','gg','g','','a'],
      ['','g','','','']
    ],[
      ['rrr','r','','bbb','bb'],
      ['rr','','bb','','pp'],
      ['','','','',''],
      ['pp','','','',''],
      ['p','','','','']
    ],[
      ['','','','',''],
      ['','mm','m','',''],
      ['mm','m','','gg','ggg'],
      ['','b','bb','','g'],
      ['','b','b','','']
    ]
  ]
  const tones = {p:'purple',a:'aqua',g:'gold',b:'blue',r:'pink',m:'mint'}
  function seed(board) {
    opening.forEach((rows,w) => rows.forEach((row,z) => row.forEach((column,x) =>
      [...column].forEach((c,y) => board[blockId([x,y,z,w])] = tones[c]))))
  }

  // Precompute every horizontal line, including lines through W.
  const lines = []
  for (let y=0;y<height;y++) {
    for (let w=0;w<slices;w++) for (let k=0;k<size;k++) {
      for (const axis of [0,2]) {
        const line = []
        for (let i=0;i<size;i++) line.push(axis===0 ? [i,y,k,w] : [k,y,i,w])
        lines.push(line)
      }
    }
    for (let x=0;x<size;x++) for (let z=0;z<size;z++)
      lines.push(Array.from({length:slices},(_,w)=>[x,y,z,w]))
  }
  function clearLines(board) {
    const waves = []
    while(true) {
      const full = lines.filter(line => line.every(p => board[blockId(p)]))
      if (!full.length) return waves
      const removed = []
      for (const line of full) for (const p of line) {
        const id = blockId(p)
        if (board[id]) removed.push({p,color:board[id]})
        board[id] = null
      }
      waves.push({removed, count:full.length, cross:full.filter(l=>l.length===slices).length})
      for (let w=0;w<slices;w++) for (let x=0;x<size;x++) for (let z=0;z<size;z++) {
        let to=0
        for (let y=0;y<height;y++) {
          const id = blockId([x,y,z,w])
          if (board[id]) {
            const color=board[id]
            board[id]=null
            board[blockId([x,to++,z,w])]=color
          }
        }
      }
    }
  }

  class Game {
    constructor(random=Math.random) {
      this.random=random
      this.board=Array(size*height*size*slices).fill(null)
      seed(this.board)
      this.bag=[]
      this.score=this.lines=0
      this.over=false
      this.piece=pieceFor(0)
      this.next=pieceFor(1)
    }
    get level() {return 1+Math.floor(this.lines/8)}
    get delay() {return Math.max(185,1500*Math.pow(.86,this.level-1))}
    valid(piece) {
      return cells(piece).every(p=>inside(p) && !this.board[blockId(p)])
    }
    tryMove(delta, piece=this.piece) {
      if (this.over) return false
      const candidate={...piece,at:add(piece.at,delta)}
      if (!this.valid(candidate)) return false
      this.piece=candidate
      return true
    }
    turn(key) {
      const [a,b]=axes[key]
      const offsets=this.piece.offsets.map(offset=>{
        const rotated=offset.slice()
        rotated[a]=-offset[b]
        rotated[b]=offset[a]
        return rotated
      })
      const candidate={...this.piece,offsets}
      // Small wall kicks let a turn pivot off a boundary or a stack.
      const kicks=[[0,0,0,0],[1,0,0,0],[-1,0,0,0],[0,0,1,0],[0,0,-1,0],
        [0,1,0,0],[0,-1,0,0]]
      if (key==='r') kicks.push(moves.q,moves.e)
      return kicks.some(delta=>this.tryMove(delta,candidate))
    }
    landing() {
      let piece=this.piece
      while(true) {
        const below={...piece,at:add(piece.at,[0,-1,0,0])}
        if (!this.valid(below)) return piece
        piece=below
      }
    }
    draw() {
      if (!this.bag.length) this.bag=shapes.map((_,i)=>i)
      return pieceFor(this.bag.splice(Math.floor(this.random()*this.bag.length),1)[0])
    }
    lock() {
      if (this.over) return []
      const landed=this.landing()
      this.score+=2*(this.piece.at[1]-landed.at[1])+10
      for (const p of cells(landed)) this.board[blockId(p)]=landed.color
      const waves=clearLines(this.board)
      waves.forEach(({count,cross},i)=>{
        this.score+=(count*100+cross*50)*(i+1)*this.level
        this.lines+=count
      })
      this.piece=this.next
      this.next=this.draw()
      // All pieces enter through W 0. Auto-routing into the side wells
      // would complete W lines for the player whenever the center fills.
      if (!this.valid(this.piece)) this.piece.at[1]=height-2
      this.over=!this.valid(this.piece)
      return waves
    }
  }
  return {Game,size,height,slices,cells,axes,moves,blockId,clearLines}
})()
if (typeof module!=='undefined') module.exports=Hyperfall
