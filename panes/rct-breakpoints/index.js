// @intent:responsibility PC-match breakpoint registration, toggle, and hit-stop management pane
export const minApiVersion = 1;
import { getRctStore, useRctStore } from '/api/plugins/panes/rct-controller/z80_core.js';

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


export default function RctBreakpointsPane() {
  const FBB = window.FBB || {};
  const React = FBB.React || window.React;
  const [state, actions] = useRctStore();

  const breakpoints = state.breakpoints || [];
  const bpType = state.bpType || 'PC_MATCH';
  const bpValue = state.bpValue || '';

  const handleAdd = () => {
    if (!bpValue) return;
    actions.addBreakpoint(bpType, bpValue);
  };

  return React.createElement(
    'div',
    { style: S.container },

    React.createElement('div', { style: S.header },
      React.createElement('span', null, 'Breakpoints'),
      React.createElement('span', { style: { color: '#38bdf8', fontSize: '10px' } }, `${breakpoints.length} Defined`)
    ),

    React.createElement('div', {
      style: {
        background: '#131822',
        padding: '6px 10px',
        display: 'flex',
        gap: '6px',
        borderBottom: '1px solid #232b3b'
      }
    },
      React.createElement('select', {
        value: bpType,
        onChange: e => actions.setBpType(e.target.value),
        style: {
          background: '#1e2433',
          color: '#fff',
          border: '1px solid #334155',
          padding: '2px 4px',
          fontSize: '11px',
          borderRadius: '3px'
        }
      },
        React.createElement('option', { value: 'PC_MATCH' }, 'PC_MATCH'),
        React.createElement('option', { value: 'MEM_READ' }, 'MEM_READ'),
        React.createElement('option', { value: 'MEM_WRITE' }, 'MEM_WRITE')
      ),
      React.createElement('input', {
        placeholder: '0x0003...',
        value: bpValue,
        onChange: e => actions.setBpValue(e.target.value),
        onKeyDown: e => { if (e.key === 'Enter') handleAdd(); },
        style: {
          flex: 1,
          background: '#1e2433',
          color: '#fff',
          border: '1px solid #334155',
          padding: '2px 6px',
          fontSize: '11px',
          borderRadius: '3px'
        }
      }),
      React.createElement('button', {
        style: S.btn('#0284c7'),
        onClick: handleAdd
      }, 'Add')
    ),

    React.createElement('div', {
      style: {
        ...S.content,
        padding: '6px 10px',
        background: '#0f131a'
      }
    },
      breakpoints.length === 0 ? React.createElement('div', {
        style: { color: '#64748b', textAlign: 'center', marginTop: '16px', fontSize: '11px' }
      }, 'No breakpoints set') :
      breakpoints.map(bp => {
        const isHit = bp.id === state.hitBpId;
        return React.createElement('div', {
          key: bp.id,
          style: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '4px 6px',
            color: isHit ? '#facc15' : '#4ade80',
            fontSize: '11px',
            background: isHit ? 'rgba(239, 68, 68, 0.2)' : '#161e2e',
            borderRadius: '3px',
            marginBottom: '4px',
            borderLeft: isHit ? '3px solid #ef4444' : '2px solid #22c55e'
          }
        },
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
            React.createElement('span', { style: { fontFamily: 'monospace' } }, `${bp.type} ${bp.condition}`),
            isHit ? React.createElement('span', {
              style: {
                background: '#dc2626',
                color: '#fff',
                fontSize: '9px',
                fontWeight: 'bold',
                padding: '1px 5px',
                borderRadius: '2px'
              }
            }, 'HIT') : null
          ),
          React.createElement('button', {
            style: {
              background: 'transparent',
              border: 'none',
              color: '#f87171',
              cursor: 'pointer',
              fontSize: '10px',
              fontWeight: 'bold',
              padding: '2px 6px'
            },
            onClick: () => actions.removeBreakpoint(bp.id)
          }, 'Del')
        );
      })
    )
  );
}
