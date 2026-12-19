// @intent:responsibility RCT execution controller toolbar pane (Run/Pause, Step, Backstep, Reset, speed slider)
export const minApiVersion = 1;
import { getRctStore, useRctStore as _useSharedRctStore } from '/api/plugins/panes/rct-controller/z80_core.js';
function useRctStore() {
  return _useSharedRctStore({ skipTurboTicks: false });
}

const S = {
  container: {
    background: '#12151c',
    color: '#e2e8f0',
    height: '100%',
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: 'SF Pro Text, -apple-system, Segoe UI, Roboto, monospace',
    fontSize: '12px',
    overflow: 'hidden',
    userSelect: 'none',
    boxSizing: 'border-box'
  },
  header: {
    background: '#1e2433',
    padding: '6px 10px',
    fontWeight: 'bold',
    fontSize: '11px',
    color: '#94a3b8',
    borderBottom: '1px solid #232b3b',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexShrink: 0
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    overflowX: 'hidden',
    background: '#161a23',
    display: 'flex',
    flexDirection: 'column'
  },
  btn: (bg = '#2563eb', disabled = false) => ({
    background: disabled ? '#334155' : bg,
    color: disabled ? '#64748b' : '#fff',
    border: 'none',
    padding: '4px 10px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 'bold',
    cursor: disabled ? 'not-allowed' : 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    opacity: disabled ? 0.7 : 1
  })
};


export default function RctControllerPane() {
  const FBB = window.FBB || {};
  const React = FBB.React || window.React;
  const [state, actions] = useRctStore();

  const isRunning = state.isRunning || false;
  const isHalted = state.halted || false;
  const isTimeTraveling = state.isTimeTraveling || false;
  const historyLen = (state.history || []).length;

  return React.createElement(
    'div',
    {
      style: {
        background: '#1a1f2c',
        borderBottom: '1px solid #2d3748',
        padding: '6px 12px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        height: '100%',
        boxSizing: 'border-box',
        overflowX: 'auto',
        fontFamily: 'SF Pro Text, -apple-system, Segoe UI, Roboto, monospace',
        fontSize: '12px'
      }
    },
    React.createElement('button', {
      style: S.btn('#2563eb', isTimeTraveling || isHalted),
      onClick: (isTimeTraveling || isHalted) ? undefined : () => actions.step(),
      disabled: isTimeTraveling || isHalted
    }, 'Step'),

    React.createElement('button', {
      style: S.btn(isRunning ? '#dc2626' : '#16a34a', isTimeTraveling || (isHalted && !isRunning)),
      onClick: (isTimeTraveling || (isHalted && !isRunning)) ? undefined : () => actions.setRunning(!isRunning),
      disabled: isTimeTraveling || (isHalted && !isRunning)
    }, isRunning ? 'Stop' : 'Run'),

    React.createElement('button', {
      style: S.btn('#475569', isTimeTraveling),
      onClick: isTimeTraveling ? undefined : () => actions.reset(),
      disabled: isTimeTraveling
    }, 'Reset'),

    React.createElement('button', {
      style: S.btn(historyLen > 0 ? '#d97706' : '#334155', isTimeTraveling || historyLen === 0),
      onClick: (isTimeTraveling || historyLen === 0) ? undefined : () => actions.backstep(),
      disabled: isTimeTraveling || historyLen === 0
    }, 'Backstep'),

    isTimeTraveling ? React.createElement('span', {
      style: {
        background: '#f59e0b',
        color: '#000',
        fontWeight: 'bold',
        padding: '2px 8px',
        borderRadius: '4px',
        fontSize: '11px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px'
      }
    }, '⏱ TIME-TRAVELING') : null,

    React.createElement('div', { style: { height: '16px', width: '1px', background: '#334155', margin: '0 4px' } }),

    React.createElement('span', { style: { color: '#94a3b8', fontSize: '11px' } }, 'Speed:'),
    React.createElement('input', {
      type: 'range',
      min: '0',
      max: '1000',
      step: '50',
      value: state.clockSpeed === undefined ? 500 : state.clockSpeed,
      onChange: e => actions.setClockSpeed(Number(e.target.value)),
      disabled: isTimeTraveling,
      style: { width: '80px', accentColor: state.clockSpeed === 0 ? '#f59e0b' : '#38bdf8' }
    }),
    React.createElement('span', {
      style: {
        color: state.clockSpeed === 0 ? '#f59e0b' : '#64748b',
        fontSize: '10px',
        fontWeight: state.clockSpeed === 0 ? 'bold' : 'normal'
      }
    }, state.clockSpeed === 0 ? '0ms (Turbo)' : `${state.clockSpeed}ms`),

    React.createElement('div', { style: { height: '16px', width: '1px', background: '#334155', margin: '0 4px' } }),

    React.createElement('span', { style: { color: '#38bdf8', fontSize: '11px', fontFamily: 'monospace' } },
      `Step: ${state.stepCount || 0}`
    ),
    React.createElement('span', { style: { color: '#38bdf8', fontSize: '11px', fontFamily: 'monospace', marginLeft: '6px' } },
      `Cycles: ${state.cycleCount || 0}`
    ),
    React.createElement('span', { style: { color: '#a3e635', fontSize: '11px', fontFamily: 'monospace', marginLeft: '6px' } },
      `Last: ${state.lastExecuted || 'NOP'}`
    ),
    state.statusMsg ? React.createElement('span', {
      style: {
        color: '#f87171',
        background: 'rgba(239, 68, 68, 0.2)',
        border: '1px solid #ef4444',
        padding: '2px 6px',
        borderRadius: '3px',
        fontFamily: 'monospace',
        fontWeight: 'bold',
        fontSize: '11px',
        marginLeft: '6px'
      }
    }, state.statusMsg) : null,

    React.createElement('div', { style: { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' } },
      React.createElement('span', { style: { color: '#38bdf8', fontWeight: 'bold' } }, 'Z80 Core:'),
      React.createElement('span', { style: { color: '#4ade80' } }, 'RTL Verified')
    )
  );
}
