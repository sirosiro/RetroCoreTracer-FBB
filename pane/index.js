export const minApiVersion = 1;
import { useRctStore } from '/api/plugins/panes/rct-controller/z80_core.js';

// @intent:responsibility RetroCoreTracer 統合スタジオ UI (共有 z80_core.js ストア利用・DPPA v1.0 準拠)
// @intent:observability CodeView, Registers, Flags, Stack, Breakpoints を単一ペインで俯瞰表示する

export default function RetroCoreTracerPane() {
  const { React, hooks: { useState } } = window.FBB;
  const [state, actions] = useRctStore({ skipTurboTicks: false });
  const [bpValue, setBpValue] = useState('');

  const regs = state.regs || {};
  const flags = state.flags || { s: 0, z: 0, h: 0, pv: 0, n: 0, c: 0 };
  const program = Array.isArray(state.program) ? state.program : [];
  const breakpoints = Array.isArray(state.breakpoints) ? state.breakpoints : [];
  const isTimeTraveling = Boolean(state.isTimeTraveling);
  const isRunning = Boolean(state.isRunning);
  const isHalted = Boolean(state.halted);
  const currentPc = state.currentPc || '0000';
  const memory = state.memory;
  const spNum = parseInt(regs.sp || '0', 16) || 0xFFF0;

  const S = {
    container: {
      background: '#12151c',
      color: '#e2e8f0',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: 'SF Pro Text, -apple-system, Segoe UI, Roboto, monospace',
      fontSize: '12px',
      overflow: 'hidden',
      userSelect: 'none'
    },
    toolbar: {
      background: '#1a1f2c',
      borderBottom: '1px solid #2d3748',
      padding: '6px 12px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      flexWrap: 'wrap'
    },
    btn: (bg = '#2563eb', disabled = false) => ({
      background: disabled ? '#334155' : bg,
      color: disabled ? '#94a3b8' : '#fff',
      border: 'none',
      padding: '4px 10px',
      borderRadius: '4px',
      fontSize: '11px',
      fontWeight: 'bold',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.6 : 1
    }),
    grid: {
      display: 'grid',
      gridTemplateColumns: '1fr 220px 200px',
      flex: 1,
      minHeight: 0,
      overflow: 'hidden'
    },
    panel: {
      background: '#161a23',
      borderRight: '1px solid #232b3b',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    },
    panelHeader: {
      background: '#1e2433',
      padding: '6px 10px',
      fontWeight: 'bold',
      fontSize: '11px',
      color: '#94a3b8',
      borderBottom: '1px solid #232b3b'
    },
    body: {
      padding: '6px 8px',
      overflowY: 'auto',
      flex: 1
    },
    footer: {
      background: '#161a23',
      borderTop: '1px solid #232b3b',
      padding: '4px 12px',
      fontSize: '11px',
      color: '#38bdf8',
      display: 'flex',
      justifyContent: 'space-between'
    }
  };

  const stackRows = [];
  if (memory && memory.length >= 65536) {
    for (let off = 0; off < 16; off += 2) {
      const addr = (spNum + off) & 0xFFFF;
      const lo = memory[addr] || 0;
      const hi = memory[(addr + 1) & 0xFFFF] || 0;
      stackRows.push({
        addr: addr.toString(16).toUpperCase().padStart(4, '0'),
        val: (((hi << 8) | lo) & 0xFFFF).toString(16).toUpperCase().padStart(4, '0')
      });
    }
  }

  return React.createElement('div', { style: S.container },
    React.createElement('div', { style: S.toolbar },
      React.createElement('button', {
        style: S.btn('#2563eb', isTimeTraveling || isHalted),
        disabled: isTimeTraveling || isHalted,
        onClick: () => actions.step && actions.step()
      }, 'Step'),
      React.createElement('button', {
        style: S.btn('#7c3aed', isTimeTraveling),
        disabled: isTimeTraveling,
        onClick: () => actions.backstep && actions.backstep()
      }, 'Backstep'),
      React.createElement('button', {
        style: S.btn(isRunning ? '#d97706' : '#059669', isTimeTraveling || isHalted),
        disabled: isTimeTraveling || isHalted,
        onClick: () => actions.setRunning && actions.setRunning(!isRunning)
      }, isRunning ? 'Pause' : 'Run'),
      React.createElement('button', {
        style: S.btn('#475569', isTimeTraveling),
        disabled: isTimeTraveling,
        onClick: () => actions.reset && actions.reset()
      }, 'Reset'),
      React.createElement('span', { style: { fontSize: '11px', color: isHalted ? '#f87171' : '#38bdf8', marginLeft: 'auto' } },
        state.statusMsg || (isHalted ? 'CPU HALTED' : `PC: 0x${currentPc}`)
      )
    ),
    React.createElement('div', { style: S.grid },
      React.createElement('div', { style: S.panel },
        React.createElement('div', { style: S.panelHeader }, 'CODE VIEW (SHARED ENGINE)'),
        React.createElement('div', { style: S.body },
          program.slice(0, 200).map((row, idx) => {
            const isCur = row.addr && row.addr.toUpperCase() === currentPc.toUpperCase();
            return React.createElement('div', {
              key: idx,
              style: {
                display: 'grid',
                gridTemplateColumns: '48px 72px 1fr',
                gap: '6px',
                padding: '2px 4px',
                background: isCur ? 'rgba(56, 189, 248, 0.18)' : 'transparent',
                color: row.isComment ? '#64748b' : (isCur ? '#38bdf8' : '#e2e8f0')
              }
            },
              React.createElement('span', null, row.addr || ''),
              React.createElement('span', { style: { color: '#94a3b8' } }, row.bytes || ''),
              React.createElement('span', null, row.isComment ? (row.comment || row.mnem || '') : `${row.label ? row.label + ' ' : ''}${row.mnem || ''} ${row.dest || ''} ${row.src || ''}`.trim())
            );
          })
        )
      ),
      React.createElement('div', { style: S.panel },
        React.createElement('div', { style: S.panelHeader }, 'REGISTERS & FLAGS'),
        React.createElement('div', { style: S.body },
          ['af', 'bc', 'de', 'hl', 'ix', 'iy', 'sp', 'pc', 'af_alt', 'bc_alt', 'de_alt', 'hl_alt'].map(k =>
            React.createElement('div', {
              key: k,
              style: { display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderBottom: '1px solid #1e293b' }
            },
              React.createElement('span', { style: { color: '#94a3b8' } }, k.toUpperCase()),
              React.createElement('span', { style: { color: '#f8fafc' } }, regs[k] || '0x0000')
            )
          ),
          React.createElement('div', { style: { display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' } },
            ['s', 'z', 'h', 'pv', 'n', 'c'].map(f =>
              React.createElement('span', {
                key: f,
                style: {
                  padding: '2px 5px',
                  borderRadius: '3px',
                  fontSize: '10px',
                  background: flags[f] ? '#0284c7' : '#1e293b',
                  color: flags[f] ? '#fff' : '#64748b'
                }
              }, `${f.toUpperCase()}:${flags[f] ? 1 : 0}`)
            )
          )
        )
      ),
      React.createElement('div', { style: { ...S.panel, borderRight: 'none' } },
        React.createElement('div', { style: S.panelHeader }, 'STACK & BREAKPOINTS'),
        React.createElement('div', { style: S.body },
          stackRows.map(r =>
            React.createElement('div', { key: r.addr, style: { display: 'flex', justifyContent: 'space-between', fontSize: '11px', padding: '1px 0' } },
              React.createElement('span', { style: { color: '#64748b' } }, `0x${r.addr}`),
              React.createElement('span', null, `0x${r.val}`)
            )
          ),
          React.createElement('div', { style: { marginTop: '10px', borderTop: '1px solid #1e293b', paddingTop: '6px' } },
            React.createElement('div', { style: { display: 'flex', gap: '4px', marginBottom: '6px' } },
              React.createElement('input', {
                value: bpValue,
                onChange: (e) => setBpValue(e.target.value),
                placeholder: '0x0003',
                style: { flex: 1, minWidth: 0, background: '#0f172a', color: '#e2e8f0', border: '1px solid #334155', borderRadius: '3px', padding: '2px 4px', fontSize: '11px' }
              }),
              React.createElement('button', {
                style: S.btn('#0ea5e9', false),
                onClick: () => {
                  if (bpValue && actions.setBpValue && actions.addBreakpoint) {
                    actions.setBpValue(bpValue);
                    actions.addBreakpoint();
                    setBpValue('');
                  }
                }
              }, '+')
            ),
            breakpoints.map(bp =>
              React.createElement('div', { key: bp.id, style: { display: 'flex', justifyContent: 'space-between', fontSize: '10px', padding: '2px 0' } },
                React.createElement('span', null, bp.condition || bp.value || ''),
                React.createElement('button', {
                  style: { background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '10px' },
                  onClick: () => actions.removeBreakpoint && actions.removeBreakpoint(bp.id)
                }, 'x')
              )
            )
          )
        )
      )
    ),
    React.createElement('div', { style: S.footer },
      React.createElement('span', null, `Step: ${state.stepCount || 0} | Cycles: ${state.cycleCount || 0}`),
      React.createElement('span', null, `Last: ${state.lastExecuted || 'NOP'}`)
    )
  );
}
