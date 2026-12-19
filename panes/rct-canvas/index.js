// @intent:responsibility Interactive zoomable Bus Glow SVG hardware signal visualization canvas pane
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


export default function RctCanvasPane() {
  const FBB = window.FBB || {};
  const React = FBB.React || window.React;
  const [state, actions] = useRctStore();

  const zoom = state.zoom || 1.0;
  const currentPc = state.currentPc || '0000';
  const bus = state.bus || { active: false, addr: '0x0000', data_in: '00', data_out: '00', cs_rom: false, cs_ram: false, unmapped: false, rd: false, wr: false, m1: false };
  const violation = state.busViolation;

  // Dynamically discover ROM and RAM regions from state.memoryRegions (SSOT: Devicetree)
  const regions = state.memoryRegions || [];
  const romReg = regions.find(r => r.readOnly) || { label: 'ROM (0000-3FFF)', base_addr: 0x0000, size: 0x4000 };
  const ramReg = regions.find(r => !r.readOnly) || { label: 'RAM (8000-FFFF)', base_addr: 0x8000, size: 0x8000 };

  const isRomActive = bus.active && bus.cs_rom;
  const isRamActive = bus.active && bus.cs_ram;
  const isRomViolation = violation && violation.type === 'ROM_WRITE';

  // Dynamic Glow for ROM Bus Wire
  let romStroke = '#334155';
  let romFilter = 'none';
  if (isRomViolation) {
    romStroke = '#ef4444';
    romFilter = 'drop-shadow(0 0 10px #ef4444)';
  } else if (isRomActive) {
    romStroke = '#f59e0b';
    romFilter = 'drop-shadow(0 0 8px #f59e0b)';
  }

  // Dynamic Glow for RAM Bus Wire
  let ramStroke = '#334155';
  let ramFilter = 'none';
  if (isRamActive) {
    if (bus.wr) {
      ramStroke = '#22c55e';
      ramFilter = 'drop-shadow(0 0 8px #22c55e)';
    } else {
      ramStroke = '#38bdf8';
      ramFilter = 'drop-shadow(0 0 8px #38bdf8)';
    }
  }

  return React.createElement(
    'div',
    { style: S.container },

    React.createElement('div', { style: S.header },
      React.createElement('span', null, 'Core Canvas (Bus Glow & Memory Parity)'),
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
        React.createElement('span', { style: { fontSize: '10px' } }, 'Zoom:'),
        React.createElement('input', {
          type: 'range',
          min: '0.6',
          max: '1.8',
          step: '0.1',
          value: zoom,
          onChange: e => actions.setZoom(Number(e.target.value)),
          style: { width: '70px', accentColor: '#38bdf8' }
        }),
        React.createElement('span', { style: { fontSize: '10px', color: '#64748b' } }, `${Math.round(zoom * 100)}%`)
      )
    ),

    React.createElement('div', {
      style: {
        flex: 1,
        background: '#0b0f17',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden'
      }
    },
      // Bus Violation Warning Banner (ROM Write Blocked / Unmapped Access)
      violation ? React.createElement('div', {
        style: {
          position: 'absolute',
          top: '10px',
          left: '10px',
          right: '10px',
          background: 'rgba(239, 68, 68, 0.95)',
          color: '#ffffff',
          padding: '6px 12px',
          borderRadius: '4px',
          fontSize: '11px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 4px 12px rgba(239, 68, 68, 0.5)',
          zIndex: 10
        }
      },
        React.createElement('span', null, `⚠️ ${violation.msg || violation.type}`),
        React.createElement('span', { style: { fontFamily: 'monospace', fontSize: '10px', background: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: '3px' } }, `${violation.addr} <= ${violation.val}`)
      ) : null,

      React.createElement('svg', {
        width: '100%',
        height: '100%',
        viewBox: '0 0 340 240',
        style: { transform: `scale(${zoom})`, transformOrigin: 'center' }
      },
        // Z80 Core Box
        React.createElement('rect', {
          x: 110, y: 20, width: 120, height: 60, rx: 6,
          fill: '#1a2233', stroke: '#38bdf8', strokeWidth: 2
        }),
        React.createElement('text', {
          x: 170, y: 45, fill: '#38bdf8', fontSize: '13px', fontWeight: 'bold', textAnchor: 'middle'
        }, 'Z80 Core'),
        React.createElement('text', {
          x: 170, y: 63, fill: '#94a3b8', fontSize: '10px', textAnchor: 'middle', fontFamily: 'monospace'
        }, `PC: 0x${currentPc}`),

        // Path to ROM (Glows ONLY when /CS_ROM is active)
        React.createElement('path', {
          d: 'M 170 80 L 170 120 L 90 120 L 90 150',
          fill: 'none',
          stroke: romStroke,
          strokeWidth: isRomActive || isRomViolation ? 3 : 2,
          strokeDasharray: isRomActive || isRomViolation ? 'none' : '4,4',
          style: {
            filter: romFilter,
            transition: 'all 0.15s ease'
          }
        }),

        // Path to RAM (Glows ONLY when /CS_RAM is active)
        React.createElement('path', {
          d: 'M 170 120 L 250 120 L 250 150',
          fill: 'none',
          stroke: ramStroke,
          strokeWidth: isRamActive ? 3 : 2,
          strokeDasharray: isRamActive ? 'none' : '4,4',
          style: {
            filter: ramFilter,
            transition: 'all 0.15s ease'
          }
        }),

        // ROM Block (Reflects DTS contract)
        React.createElement('rect', {
          x: 40, y: 150, width: 100, height: 50, rx: 4,
          fill: isRomViolation ? '#450a0a' : (isRomActive ? '#30180a' : '#261719'),
          stroke: isRomViolation ? '#ef4444' : (isRomActive ? '#f59e0b' : '#ef4444'),
          strokeWidth: isRomActive || isRomViolation ? 2 : 1.5,
          style: { transition: 'all 0.15s ease' }
        }),
        React.createElement('text', {
          x: 90, y: 172, fill: isRomViolation ? '#ef4444' : '#f87171', fontSize: '10px', textAnchor: 'middle', fontWeight: 'bold'
        }, romReg.label || 'ROM (0000-3FFF)'),
        React.createElement('text', {
          x: 90, y: 187, fill: '#94a3b8', fontSize: '8px', textAnchor: 'middle', fontFamily: 'monospace'
        }, isRomViolation ? '[WP BLOCKED]' : (isRomActive ? (bus.rd ? 'READ ACTIVE' : 'WRITE ATTEMPT') : 'READ ONLY')),

        // RAM Block (Reflects DTS contract)
        React.createElement('rect', {
          x: 200, y: 150, width: 100, height: 50, rx: 4,
          fill: isRamActive ? (bus.wr ? '#052e16' : '#082f49') : '#15241b',
          stroke: isRamActive ? (bus.wr ? '#22c55e' : '#38bdf8') : '#22c55e',
          strokeWidth: isRamActive ? 2 : 1.5,
          style: { transition: 'all 0.15s ease' }
        }),
        React.createElement('text', {
          x: 250, y: 172, fill: isRamActive ? (bus.wr ? '#4ade80' : '#7dd3fc') : '#22c55e', fontSize: '10px', textAnchor: 'middle', fontWeight: 'bold'
        }, ramReg.label || 'RAM (8000-FFFF)'),
        React.createElement('text', {
          x: 250, y: 187, fill: '#94a3b8', fontSize: '8px', textAnchor: 'middle', fontFamily: 'monospace'
        }, isRamActive ? (bus.wr ? 'WRITE' : 'READ') : 'READ / WRITE')
      ),

      // Bottom Signal Status Bar with /CS_ROM & /CS_RAM Badges
      React.createElement('div', {
        style: {
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'rgba(15, 23, 42, 0.95)',
          borderTop: '1px solid #1e293b',
          padding: '4px 12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '10px',
          fontFamily: 'monospace'
        }
      },
        React.createElement('div', { style: { display: 'flex', gap: '8px' } },
          React.createElement('span', { style: { color: bus.active ? '#38bdf8' : '#475569' } }, `ADDR: ${bus.addr || '0x0000'}`),
          React.createElement('span', { style: { color: bus.active ? (bus.wr ? '#22c55e' : '#f59e0b') : '#475569' } }, `DATA: ${bus.wr ? (bus.data_out || '00') : (bus.data_in || '00')}`)
        ),
        React.createElement('div', { style: { display: 'flex', gap: '5px' } },
          [
            { name: 'MREQ', active: bus.active && bus.mreq },
            { name: 'RD', active: bus.active && bus.rd },
            { name: 'WR', active: bus.active && bus.wr },
            { name: 'M1', active: bus.active && bus.m1 },
            { name: '/CS_ROM', active: bus.active && bus.cs_rom },
            { name: '/CS_RAM', active: bus.active && bus.cs_ram }
          ].map(sig => {
            const isChipSelect = sig.name.startsWith('/CS');
            let bg = '#1e293b';
            let fg = '#475569';
            if (sig.active) {
              if (sig.name === 'WR' || isRomViolation) {
                bg = '#991b1b'; fg = '#fca5a5';
              } else if (isChipSelect) {
                bg = sig.name === '/CS_ROM' ? '#b45309' : '#0369a1';
                fg = sig.name === '/CS_ROM' ? '#fde68a' : '#bae6fd';
              } else {
                bg = '#15803d'; fg = '#86efac';
              }
            }
            return React.createElement('span', {
              key: sig.name,
              style: {
                background: bg,
                color: fg,
                padding: '1px 5px',
                borderRadius: '3px',
                fontWeight: 'bold',
                border: sig.active ? '1px solid currentColor' : '1px solid transparent',
                transition: 'all 0.1s ease'
              }
            }, sig.name);
          })
        )
      )
    )
  );
}
