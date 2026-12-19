// @intent:responsibility DTS-aware (ROM0 RO / Unmapped / RAM0 RW) 64KB memory map & Hex/ASCII dump pane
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


export default function RctMemoryPane() {
  const FBB = window.FBB || {};
  const React = FBB.React || window.React;
  const { useState, useEffect, useRef } = FBB.hooks || React;
  const [state] = useRctStore();

  const memory = state.memory || new Uint8Array(65536);
  const currentPcNum = parseInt(state.currentPc || '0000', 16);

  const containerRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(400);
  const [gotoAddr, setGotoAddr] = useState('');

  const ROW_HEIGHT = 20;
  const TOTAL_ROWS = 4096;
  const TOTAL_HEIGHT = TOTAL_ROWS * ROW_HEIGHT;

  useEffect(() => {
    if (!containerRef.current) return;
    const updateSize = () => {
      if (containerRef.current) {
        setViewportHeight(containerRef.current.clientHeight);
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const handleScroll = (e) => {
    setScrollTop(e.target.scrollTop);
  };

  const handleGoto = () => {
    if (!gotoAddr) return;
    const target = parseInt(gotoAddr.replace('0x', ''), 16);
    if (!isNaN(target) && target >= 0 && target <= 0xFFFF) {
      const row = Math.floor(target / 16);
      if (containerRef.current) {
        containerRef.current.scrollTop = row * ROW_HEIGHT;
      }
    }
  };

  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 4);
  const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT) + 8;
  const endIndex = Math.min(TOTAL_ROWS, startIndex + visibleCount);

  const rows = [];
  for (let r = startIndex; r < endIndex; r++) {
    const rowAddr = r * 16;
    const addrHex = rowAddr.toString(16).padStart(4, '0').toUpperCase();

    const byteSpans = [];
    let asciiStr = '';
    for (let b = 0; b < 16; b++) {
      const byteAddr = rowAddr + b;
      const val = memory[byteAddr] || 0;
      const hexVal = val.toString(16).padStart(2, '0').toUpperCase();
      const isPc = byteAddr === currentPcNum;

      byteSpans.push(React.createElement('span', {
        key: b,
        style: {
          color: isPc ? '#facc15' : (val !== 0 ? '#4ade80' : '#475569'),
          background: isPc ? '#3f3810' : 'transparent',
          fontWeight: isPc ? 'bold' : 'normal',
          width: '18px',
          textAlign: 'center',
          display: 'inline-block',
          borderRadius: '2px'
        }
      }, hexVal));

      asciiStr += (val >= 32 && val <= 126) ? String.fromCharCode(val) : '.';
    }

    rows.push(React.createElement('div', {
      key: r,
      style: {
        height: `${ROW_HEIGHT}px`,
        lineHeight: `${ROW_HEIGHT}px`,
        display: 'flex',
        gap: '8px',
        whiteSpace: 'nowrap',
        padding: '0 8px',
        fontSize: '11px',
        fontFamily: 'monospace'
      }
    },
      React.createElement('span', {
        style: { color: '#38bdf8', width: '45px', flexShrink: 0 }
      }, `${addrHex}:`),
      React.createElement('div', {
        style: { display: 'flex', gap: '6px', width: '380px', flexShrink: 0 }
      }, byteSpans),
      React.createElement('span', {
        style: { color: '#64748b', marginLeft: '14px', letterSpacing: '1px' }
      }, asciiStr)
    ));
  }

  return React.createElement(
    'div',
    { style: S.container },

    React.createElement('div', { style: S.header },
      React.createElement('span', null, 'Memory Map & Hex Dump (0x0000 - 0xFFFF)'),
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
        React.createElement('span', { style: { fontSize: '10px', color: '#64748b' } }, 'Goto:'),
        React.createElement('input', {
          placeholder: '0x8000',
          value: gotoAddr,
          onChange: e => setGotoAddr(e.target.value),
          onKeyDown: e => { if (e.key === 'Enter') handleGoto(); },
          style: { width: '55px', background: '#0b0f17', color: '#fff', border: '1px solid #334155', padding: '1px 4px', fontSize: '10px', borderRadius: '2px' }
        }),
        React.createElement('button', {
          style: { ...S.btn('#0284c7'), padding: '2px 6px', fontSize: '10px' },
          onClick: handleGoto
        }, 'Go')
      )
    ),

    React.createElement('div', {
      style: {
        background: '#131822',
        padding: '4px 10px',
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '10px',
        fontFamily: 'monospace',
        borderBottom: '1px solid #232b3b',
        flexShrink: 0
      }
    },
      React.createElement('span', { style: { color: '#38bdf8' } }, (state.memoryRegions && state.memoryRegions.length > 0) ? state.memoryRegions.map(r => `${r.name.toUpperCase()}: 0x${r.base_addr.toString(16).padStart(4, '0').toUpperCase()}-0x${(r.base_addr + r.size - 1).toString(16).padStart(4, '0').toUpperCase()} (${r.readOnly ? 'RO' : 'RW'})`).join(' | ') : 'Address Space: 0x0000 - 0xFFFF (Flat RAM)'),
      React.createElement('span', { style: { color: '#4ade80' } }, 'Green: Non-Zero Data / Yellow: PC')
    ),

    React.createElement('div', {
      ref: containerRef,
      onScroll: handleScroll,
      style: {
        flex: 1,
        overflowY: 'auto',
        overflowX: 'hidden',
        background: '#090d14',
        position: 'relative'
      }
    },
      React.createElement('div', { style: { height: `${TOTAL_HEIGHT}px`, width: '100%', position: 'relative' } },
        React.createElement('div', {
          style: {
            position: 'absolute',
            top: `${startIndex * ROW_HEIGHT}px`,
            left: 0,
            right: 0
          }
        }, rows)
      )
    )
  );
}
