import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { makeScene, Vector3 } from '../public/assets/tour/models.js'

// Keep the real meshes, scene fitting and camera projection. Only skip GPU drawing.
const source = readFileSync(new URL('../public/assets/story/machines.js', import.meta.url), 'utf8')
const createMachines = runInNewContext(source.replace(/^import .*$/m, '').replace(/^export /gm, '') + '\ncreateMachines', {
  makeScene, Vector3, devicePixelRatio: 2,
  rendererFor: () => ({
    shadowMap: {}, setPixelRatio() {}, setSize() {}, clearDepth() {}, clear() {}, dispose() {},
    render(scene) { scene.updateMatrixWorld() }
  })
})

test('储能柜显示屏推近时投影连续且可逆，宽屏、竖窗和手机均精确收于中心', t => {
  for (const [clientWidth, clientHeight, mobile] of [[1056, 799, false], [687, 932, false], [371, 321, true]]) {
    const engine = createMachines({ clientWidth, clientHeight }, mobile)
    t.after(engine.dispose)
    const frames = []
    for (let i = 0; i <= 80; i++) {
      const p = 2 + i / 100
      const { x, y } = engine.render(p)
      const label = clientWidth + 'px @ ' + p
      assert.ok([x, y].every(n => Number.isFinite(n) && n >= 0 && n <= 1), label)
      if (i) {
        const prev = frames.at(-1)
        assert.ok(Math.hypot(x - prev.x, y - prev.y) < .05, '投影跳变 ' + label)
      }
      frames.push({ x, y })
    }
    const end = frames.at(-1)
    assert.ok(frames[0].x > .6)
    assert.ok(Math.hypot(end.x - .5, end.y - .5) < 1e-10)
    for (let i = frames.length - 1; i >= 0; i--) {
      assert.deepEqual({ ...engine.render(2 + i / 100) }, frames[i])
    }
  }
})

test('画布尺寸变化时重新投影，回到光伏段清除储能锚点', t => {
  const canvas = { clientWidth: 1056, clientHeight: 799 }
  const engine = createMachines(canvas)
  t.after(engine.dispose)
  const first = { ...engine.render(2) }
  canvas.clientWidth = 600
  assert.notEqual(engine.render(2).y, first.y)
  canvas.clientWidth = 1056
  assert.deepEqual({ ...engine.render(2) }, first)
  engine.render(1.5)
  for (const { x, y } of [engine.connectors.solar, engine.connectors.storage]) {
    assert.ok(Number.isFinite(x) && Number.isFinite(y))
  }
  assert.equal(engine.render(1), undefined)
  assert.equal(engine.connectors.storage, undefined)
})
