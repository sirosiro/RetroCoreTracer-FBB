// @intent:responsibility SP-following 64KB stack Hex/ASCII inspector with TOS word and stack depth readout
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
    padding: '3px 8px',
    borderRadius: '4px',
    fontSize: '10px',
    fontWeight: 'bold',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    transition: 'background 0.15s ease'
  })
};


export default function RctStackPane() {
  const FBB = window.FBB || {};
  const React = FBB.React || window.React;
  const { useState, useEffect, useRef } = FBB.hooks || React;
  const [state] = useRctStore();

  const memory = state.memory || new Uint8Array(65536);
  const spHex = state.regs?.sp || '0x0000';
  const spNum = parseInt(spHex.replace('0x', ''), 16) || 0;

  const containerRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(400);
  const [autoTrack, setAutoTrack] = useState(true);

  const ROW_HEIGHT = 20;
  const TOTAL_ROWS = 4096;
  const TOTAL_HEIGHT = TOTAL_ROWS * ROW_HEIGHT;

  const scrollToSp = () => {
    if (containerRef.current) {
      const spRow = spNum === 0 ? 4095 : Math.floor(spNum / 16);
      const targetScroll = Math.max(0, Math.min(TOTAL_HEIGHT - viewportHeight, (spRow * ROW_HEIGHT) - Math.floor(viewportHeight / 2)));
      containerRef.current.scrollTop = targetScroll;
      setScrollTop(targetScroll);
    }
  };

  const scrollToBottom = () => {
    if (containerRef.current) {
      containerRef.current.scrollTop = TOTAL_HEIGHT;
      setScrollTop(containerRef.current.scrollTop);
    }
  };

  useEffect(() => {
    if (containerRef.current) {
      scrollToSp();
    }
  }, []);

  useEffect(() => {
    if (autoTrack && containerRef.current) {
      scrollToSp();
    }
  }, [spNum, viewportHeight, autoTrack]);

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

  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 4);
  const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT) + 8;
  const endIndex = Math.min(TOTAL_ROWS, startIndex + visibleCount);

  // Compute TOS (Top of Stack) Word and Stack Depth
  const depthBytes = spNum === 0 ? 0 : ((0x10000 - spNum) & 0xFFFF);
  const tosVal = spNum === 0 ? 0 : (((memory[(spNum + 1) & 0xFFFF] || 0) << 8) | (memory[spNum] || 0));
  const tosHex = spNum === 0 ? 'Empty (SP=0)' : ('0x' + tosVal.toString(16).padStart(4, '0').toUpperCase());

  const rows = [];
  for (let r = startIndex; r < endIndex; r++) {
    const rowAddr = r * 16;
    const addrHex = rowAddr.toString(16).padStart(4, '0').toUpperCase();
    const containsSp = (spNum === 0 && rowAddr === 0xFFF0) || (spNum !== 0 && spNum >= rowAddr && spNum < rowAddr + 16);

    const byteSpans = [];
    let asciiStr = '';
    for (let b = 0; b < 16; b++) {
      const byteAddr = rowAddr + b;
      const val = memory[byteAddr] || 0;
      const hexVal = val.toString(16).padStart(2, '0').toUpperCase();
      const isSpByte = spNum !== 0 && (byteAddr === spNum || byteAddr === ((spNum + 1) & 0xFFFF));

      byteSpans.push(React.createElement('span', {
        key: b,
        style: {
          color: isSpByte ? '#38bdf8' : (val !== 0 ? '#4ade80' : '#475569'),
          background: isSpByte ? 'rgba(56, 189, 248, 0.25)' : 'transparent',
          fontWeight: isSpByte ? 'bold' : 'normal',
          width: '18px',
          textAlign: 'center',
          display: 'inline-block',
          borderRadius: '2px',
          borderBottom: isSpByte ? '2px solid #38bdf8' : 'none'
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
        fontFamily: 'monospace',
        background: containsSp ? 'rgba(56, 189, 248, 0.08)' : 'transparent',
        borderLeft: containsSp ? '3px solid #38bdf8' : '3px solid transparent'
      }
    },
      React.createElement('span', {
        style: { color: containsSp ? '#38bdf8' : '#64748b', width: '45px', flexShrink: 0, fontWeight: containsSp ? 'bold' : 'normal' }
      }, `${addrHex}:`),
      React.createElement('div', {
        style: { display: 'flex', gap: '6px', width: '380px', flexShrink: 0 }
      }, byteSpans),
      React.createElement('span', {
        style: { color: '#64748b', marginLeft: '14px', letterSpacing: '1px' }
      }, asciiStr),
      containsSp ? React.createElement('span', {
        style: {
          marginLeft: 'auto',
          color: '#ffffff',
          fontSize: '9px',
          fontWeight: 'bold',
          background: spNum === 0 ? '#475569' : '#0284c7',
          padding: '1px 5px',
          borderRadius: '3px',
          alignSelf: 'center',
          letterSpacing: '0.5px'
        }
      }, spNum === 0 ? 'SP: 0x0000 (Top of RAM)' : `TOS: ${spHex}`) : null
    ));
  }

  return React.createElement(
    'div',
    { style: S.container },

    React.createElement('div', { style: S.header },
      React.createElement('span', null, 'Stack Inspector (0x0000 - 0xFFFF)'),
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
        React.createElement('span', {
          style: {
            color: '#38bdf8',
            fontFamily: 'monospace',
            fontSize: '11px',
            background: 'rgba(56, 189, 248, 0.1)',
            padding: '2px 6px',
            borderRadius: '3px',
            border: '1px solid rgba(56, 189, 248, 0.3)'
          }
        }, `SP: ${spHex}`),
        React.createElement('button', {
          style: {
            ...S.btn(autoTrack ? '#059669' : '#475569'),
            padding: '2px 8px',
            fontSize: '10px'
          },
          onClick: () => setAutoTrack(!autoTrack)
        }, autoTrack ? 'Track SP: ON' : 'Track SP: OFF'),
        React.createElement('button', {
          style: { ...S.btn('#0284c7'), padding: '2px 8px', fontSize: '10px' },
          onClick: scrollToSp
        }, 'Center SP')
      )
    ),

    React.createElement('div', {
      style: {
        background: '#131822',
        padding: '5px 10px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: '10px',
        fontFamily: 'monospace',
        borderBottom: '1px solid #232b3b',
        flexShrink: 0
      }
    },
      React.createElement('div', { style: { display: 'flex', gap: '14px' } },
        React.createElement('span', { style: { color: '#94a3b8' } },
          'TOS Word [SP]: ',
          React.createElement('span', { style: { color: '#facc15', fontWeight: 'bold' } }, tosHex)
        ),
        React.createElement('span', { style: { color: '#94a3b8' } },
          'Stack Depth: ',
          React.createElement('span', { style: { color: '#38bdf8', fontWeight: 'bold' } },
            depthBytes <= 512 ? `${depthBytes}B (${Math.floor(depthBytes / 2)} words)` : `${depthBytes}B`
          )
        )
      ),
      React.createElement('span', { style: { color: '#64748b' } }, 'Growth: 0xFFFF → 0x0000 (Downwards)')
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
