// @intent:responsibility Main/alternate Z80 registers, flags, and mutation highlight badge inspector pane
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
  btn: (bg = '#2563eb') => ({
    background: bg,
    color: '#fff',
    border: 'none',
    padding: '4px 10px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 'bold',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px'
  })
};


export default function RctRegistersPane() {
  const FBB = window.FBB || {};
  const React = FBB.React || window.React;
  const [state] = useRctStore();

  const regs = state.regs || {};
  const flags = state.flags || { s: 0, z: 0, h: 0, pv: 0, n: 0, c: 0 };
  const isTimeTraveling = state.isTimeTraveling || false;

  return React.createElement(
    'div',
    { style: S.container },

    React.createElement('div', { style: S.header },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
        React.createElement('span', null, 'Z80 Status Flags & Registers'),
        isTimeTraveling ? React.createElement('span', {
          style: {
            background: '#f59e0b',
            color: '#000',
            fontWeight: 'bold',
            padding: '1px 5px',
            borderRadius: '3px',
            fontSize: '9px'
          }
        }, 'TIME-TRAVEL') : null
      ),
      React.createElement('span', { style: { color: state.lastOpType === 'POP' ? '#38bdf8' : '#94a3b8', fontSize: '10px', fontWeight: state.lastOpType === 'POP' ? 'bold' : 'normal' } }, state.lastOpDesc || 'State')
    ),

    React.createElement('div', {
      style: {
        background: '#131822',
        padding: '6px 12px',
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: 'monospace',
        fontWeight: 'bold',
        borderBottom: '1px solid #232b3b'
      }
    },
      ['S', 'Z', 'H', 'PV', 'N', 'C'].map(fKey => {
        const val = flags[fKey.toLowerCase()] ?? 0;
        return React.createElement('div', { key: fKey, style: { display: 'flex', gap: '3px', alignItems: 'center' } },
          React.createElement('span', { style: { color: '#64748b' } }, `${fKey}:`),
          React.createElement('span', {
            style: {
              color: val ? '#facc15' : '#475569',
              background: val ? 'rgba(250, 204, 21, 0.15)' : 'transparent',
              padding: '1px 4px',
              borderRadius: '2px'
            }
          }, val)
        );
      })
    ),

    React.createElement('div', { style: { ...S.content, padding: '10px', fontFamily: 'monospace' } },
      React.createElement('div', { style: { color: '#38bdf8', fontWeight: 'bold', marginBottom: '4px', fontSize: '11px' } }, 'Main Registers'),
      ['af', 'bc', 'de', 'hl'].map(k => {
        const isUpdated = state.lastUpdatedReg === k;
        const isPopped = isUpdated && state.lastOpType === 'POP';
        return React.createElement('div', {
          key: k, style: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '3px 6px',
            marginBottom: '2px',
            borderRadius: '3px',
            background: isUpdated ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
            border: isUpdated ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid transparent',
            transition: 'all 0.15s ease'
          }
        },
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
            React.createElement('span', { style: { color: isUpdated ? '#38bdf8' : '#94a3b8', fontWeight: isUpdated ? 'bold' : 'normal' } }, `${k.toUpperCase()}:`),
            isUpdated ? React.createElement('span', {
              style: {
                color: '#fff',
                fontSize: '8px',
                fontWeight: 'bold',
                background: isPopped ? '#0284c7' : '#059669',
                padding: '1px 5px',
                borderRadius: '2px'
              }
            }, isPopped ? 'POPPED' : 'LOADED') : null
          ),
          React.createElement('span', { style: { color: isUpdated ? '#38bdf8' : '#facc15', fontWeight: 'bold' } }, regs[k] || '0x0000')
        );
      }),

      React.createElement('div', { style: { color: '#38bdf8', fontWeight: 'bold', marginTop: '10px', marginBottom: '4px', fontSize: '11px' } }, 'Alternate Registers'),
      ['af_alt', 'bc_alt', 'de_alt', 'hl_alt'].map(k => React.createElement('div', {
        key: k, style: { display: 'flex', justifyContent: 'space-between', padding: '3px 0' }
      },
        React.createElement('span', { style: { color: '#94a3b8' } }, `${k.replace('_alt', '').toUpperCase()}':`),
        React.createElement('span', { style: { color: '#fb923c' } }, regs[k] || '0x0000')
      )),

      React.createElement('div', { style: { color: '#38bdf8', fontWeight: 'bold', marginTop: '10px', marginBottom: '4px', fontSize: '11px' } }, 'Index & Pointers'),
      ['ix', 'iy', 'sp', 'pc'].map(k => {
        const isUpdated = state.lastUpdatedReg === k;
        const isPopped = isUpdated && state.lastOpType === 'POP';
        return React.createElement('div', {
          key: k, style: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '3px 6px',
            marginBottom: '2px',
            borderRadius: '3px',
            background: isUpdated ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
            border: isUpdated ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid transparent',
            transition: 'all 0.15s ease'
          }
        },
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
            React.createElement('span', { style: { color: isUpdated ? '#38bdf8' : '#94a3b8', fontWeight: isUpdated ? 'bold' : 'normal' } }, `${k.toUpperCase()}:`),
            isUpdated ? React.createElement('span', {
              style: {
                color: '#fff',
                fontSize: '8px',
                fontWeight: 'bold',
                background: isPopped ? '#0284c7' : '#059669',
                padding: '1px 5px',
                borderRadius: '2px'
              }
            }, isPopped ? 'POPPED' : 'LOADED') : null
          ),
          React.createElement('span', { style: { color: k === 'pc' ? '#4ade80' : '#38bdf8', fontWeight: 'bold' } }, regs[k] || '0x0000')
        );
      }),

      React.createElement('div', { style: { color: '#38bdf8', fontWeight: 'bold', marginTop: '10px', marginBottom: '4px', fontSize: '11px' } }, 'Special Control'),
      ['i', 'r', 'im'].map(k => React.createElement('div', {
        key: k, style: { display: 'flex', justifyContent: 'space-between', padding: '3px 0' }
      },
        React.createElement('span', { style: { color: '#94a3b8' } }, `${k.toUpperCase()}:`),
        React.createElement('span', { style: { color: '#cbd5e1' } }, regs[k] !== undefined ? String(regs[k]) : '0')
      ))
    )
  );
}
