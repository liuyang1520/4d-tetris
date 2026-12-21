const { test } = require('node:test')
const assert = require('node:assert/strict')
const { Game, cells, size, height, slices, blockId, clearLines, moves, axes } = require('./engine.js')

test('the opening is stable until the player drops, then clears two W lines', () => {
  const g = new Game()
  assert.deepEqual(clearLines(g.board), [])
  const [wave] = g.lock()
  assert.equal(wave.count, 2)
  assert.equal(wave.cross, 2)
  assert.equal(g.lines, 2)
  assert.equal(g.score, 324)
  assert.equal(g.piece.color, 'gold')
})

test('all rotations are reversible, with the fourth turn passing through all slices', () => {
  for (const axis of Object.keys(axes)) {
    const g = new Game()
    const old = cells(g.piece)
    assert.ok(g.turn(axis))
    if (axis === 'r') {
      assert.deepEqual(new Set(cells(g.piece).map(p=>p[3])), new Set([0,1,2]))
      assert.ok(!g.tryMove(moves.q))
      assert.ok(!g.tryMove(moves.e))
    }
    for(let i=0;i<3;i++) assert.ok(g.turn(axis))
    assert.deepEqual(cells(g.piece),old)
  }
})

test('a W piece lands as one object on the tallest obstacle in its path', () => {
  const g = new Game()
  g.board.fill(null)
  g.board[blockId([2,3,2,0])] = 'blue'
  g.turn('r')
  const landed = g.landing()
  assert.equal(landed.at[1],4)
  assert.ok(g.valid(landed))
  assert.ok(!g.tryMove([0,-1,0,0],landed))
  assert.equal(g.lock()[0].cross,1)
})

test('each horizontal axis clears and intersections are removed only once', () => {
  const { board } = new Game()
  board.fill(null)
  for(let a=0;a<size;a++) {
    board[blockId([a,0,2,1])] = 'pink'
    board[blockId([2,0,a,1])] = 'purple'
  }
  for(let w=0;w<slices;w++) board[blockId([2,0,2,w])] = 'aqua'
  const [wave] = clearLines(board)
  assert.equal(wave.count,3)
  assert.equal(wave.removed.length,11)
  assert.ok(board.every(b=>b===null))
})

test('gravity after a clear can complete another line', () => {
  const { board } = new Game()
  board.fill(null)
  for(let w=0;w<slices;w++) board[blockId([2,0,2,w])] = 'gold'
  for(let x=0;x<size;x++) board[blockId([x,x===2||x===1?1:0,2,1])] = 'blue'
  assert.deepEqual(clearLines(board).map(w=>w.count),[1,1])
  assert.ok(board.every(b=>b===null))
})

test('the center entrance can use headroom but never auto-routes to side wells', () => {
  for (const blocked of [false,true]) {
    const g = new Game()
    g.board.fill(null)
    g.tryMove(moves.q)
    g.board[blockId([2,height-3,2,1])] = 'purple'
    if (blocked) g.board[blockId([2,height-2,2,1])] = 'pink'
    g.lock()
    assert.deepEqual(g.piece.at,[2,height-2,2,1])
    assert.equal(g.over,blocked)
    if (blocked) {
      const before=g.board.slice(), score=g.score
      g.lock()
      assert.deepEqual(g.board,before)
      assert.equal(g.score,score)
    }
  }
})

test('hard drop alone tops out quickly across different piece sequences', () => {
  for (let i=1;i<=200;i++) {
    let seed=i
    const g=new Game(()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32))
    for (let n=0;!g.over && n<15;n++) g.lock()
    assert.ok(g.over, 'hard drop loop on seed '+i)
    assert.equal(g.lines,2)
  }
})

test('the guided moves clear two W lines and then one ordinary row', () => {
  const g = new Game()
  g.turn('r')
  g.turn('r')
  assert.equal(g.lock()[0].cross,2)
  for (const k of ['q','ArrowRight','ArrowUp','ArrowUp']) assert.ok(g.tryMove(moves[k]))
  assert.ok(g.tryMove([0,-1,0,0]))
  const [wave]=g.lock()
  assert.equal(wave.count,1)
  assert.equal(wave.cross,0)
  assert.equal(g.lines,3)
})

test('mixed inputs keep every live piece in bounds, and scoring increases', () => {
  let seed=42
  function random(){seed=(1664525*seed+1013904223)>>>0;return seed/2**32}
  const controls=[...Object.keys(moves),...Object.keys(axes)]
  let g=new Game(random)
  for(let turn=0;turn<600;turn++){
    if(g.over) g=new Game(random)
    const score=g.score
    for(let step=0;step<9;step++){
      const k=controls[Math.floor(random()*controls.length)]
      if(moves[k]) g.tryMove(moves[k])
      else g.turn(k)
      assert.ok(g.valid(g.piece))
      const positions=cells(g.piece)
      assert.equal(new Set(positions.map(blockId)).size,positions.length)
    }
    assert.ok(g.valid(g.landing()))
    g.lock()
    assert.ok(g.score>score)
    assert.deepEqual(clearLines(g.board),[])
  }
})
