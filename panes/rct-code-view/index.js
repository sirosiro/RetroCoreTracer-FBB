// @intent:responsibility 8-column structured disassembly/listing view with PC tracking, breakpoints, hover tips, and resizable columns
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


const DEFAULT_COL_WIDTHS = {
  addr: 48,
  bp: 22,
  bytes: 58,
  label: 140,
  mnem: 68,
  dest: 60,
  src: 60,
  comment: 280
};

const COLUMNS = [
  { key: 'addr', label: 'Addr' },
  { key: 'bp', label: '' },
  { key: 'bytes', label: 'Bytes' },
  { key: 'label', label: 'Label' },
  { key: 'mnem', label: 'Mnemonic' },
  { key: 'dest', label: 'Dest' },
  { key: 'src', label: 'Src' },
  { key: 'comment', label: 'Comment' }
];

export default function RctCodeViewPane(props = {}) {
  const FBB = window.FBB || {};
  const React = FBB.React || window.React;
  const { useState, useRef, useEffect, useMemo } = FBB.hooks || React;
  const [state, actions] = useRctStore();

  const findPcBreakpoint = (breakpoints, addrStr) => {
    if (!breakpoints || !addrStr) return null;
    const targetHex = addrStr.replace(/^0x/i, '').padStart(4, '0').toUpperCase();
    return breakpoints.find(bp => {
      if (bp.type !== 'PC_MATCH') return false;
      const match = bp.condition.match(/(?:0x)?([0-9a-fA-F]{1,4})/);
      return match && match[1].padStart(4, '0').toUpperCase() === targetHex;
    });
  };

  const togglePcBreakpoint = (addrStr) => {
    if (!addrStr || !actions) return;
    const targetHex = addrStr.replace(/^0x/i, '').padStart(4, '0').toUpperCase();
    const existing = findPcBreakpoint(state.breakpoints, targetHex);
    if (existing) {
      if (typeof actions.removeBreakpoint === 'function') {
        actions.removeBreakpoint(existing.id);
      }
    } else {
      if (typeof actions.addBreakpoint === 'function') {
        actions.addBreakpoint('PC_MATCH', `0x${targetHex}`);
      }
    }
  };

  // Keyboard Shortcuts: Enter for Step, Shift+Enter for Backstep, 'r' for Reset, 'g' for Run
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) {
        return;
      }
      // Never intercept browser system shortcuts (e.g. Ctrl+R, Cmd+R for reload)
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const store = window.__RCT_STORE__;
      if (!store || !store.actions) return;
      const curState = store.getState();
      if (curState.isTimeTraveling) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) {
          if (typeof store.actions.backstep === 'function') {
            store.actions.backstep();
          }
        } else {
          if (typeof store.actions.step === 'function') {
            store.actions.step();
          }
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (typeof store.actions.reset === 'function') {
          store.actions.reset();
        }
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        if (typeof store.actions.setRunning === 'function') {
          store.actions.setRunning(!curState.isRunning);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const program = state.program || [];
  const currentPc = state.currentPc || '0000';
  const activeRowRef = useRef(null);
  const tableContainerRef = useRef(null);

  // Floating hover tooltip state
  const [tooltip, setTooltip] = useState(null);

  // Configurable scroll margin (remaining lines kept visible ahead/behind cursor)
  const getInitialScrollMargin = () => {
    if (props.params && typeof props.params.scrollMargin === 'number') {
      return props.params.scrollMargin;
    }
    if (typeof localStorage !== 'undefined') {
      try {
        const saved = parseInt(localStorage.getItem('fbb_rct_code_view_scroll_margin'), 10);
        if (!isNaN(saved) && saved >= 0 && saved <= 30) {
          return saved;
        }
      } catch (e) {}
    }
    return 5;
  };

  const [scrollMargin, setScrollMargin] = useState(getInitialScrollMargin);

  const saveScrollMargin = (newMargin) => {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('fbb_rct_code_view_scroll_margin', String(newMargin));
      } catch (e) {}
    }
    if (props.api && typeof props.api.updateParameters === 'function') {
      try {
        props.api.updateParameters({ ...(props.params || {}), scrollMargin: newMargin });
      } catch (e) {}
    }
  };

  // Fast symbol table lookup (Labels and EQU constants)
  const safeUseMemo = useMemo || ((fn) => fn());
  const symbolTable = safeUseMemo(() => {
    const map = new Map();
    for (let i = 0; i < program.length; i++) {
      const p = program[i];
      if (p.label) {
        const clean = p.label.replace(/:+$/, '').trim();
        if (clean) {
          let addr = p.addr ? parseInt(p.addr, 16) : null;
          if (addr !== null && !isNaN(addr)) {
            map.set(clean, {
              name: clean,
              type: 'label',
              addr: addr,
              hex: '0x' + addr.toString(16).padStart(4, '0').toUpperCase(),
              dec: addr,
              lineIndex: i
            });
          }
        }
      }
      if (p.mnem && /\bEQU\b/i.test(p.mnem)) {
        const equMatch = p.mnem.match(/([A-Za-z_][A-Za-z0-9_]*)\s*:\s*EQU\s+([^;\n\r]+)/i) ||
                         p.mnem.match(/([A-Za-z_][A-Za-z0-9_]*)\s+EQU\s+([^;\n\r]+)/i);
        if (equMatch) {
          const name = equMatch[1].trim();
          const raw = equMatch[2].trim();
          let val = null;
          if (/^0x[0-9a-f]+$/i.test(raw)) val = parseInt(raw, 16);
          else if (/^\$[0-9a-f]+$/i.test(raw)) val = parseInt(raw.slice(1), 16);
          else if (/^[0-9]+$/.test(raw)) val = parseInt(raw, 10);
          map.set(name, {
            name: name,
            type: 'equ',
            raw: raw,
            value: val,
            hex: val !== null ? '0x' + (val & 0xFFFF).toString(16).padStart(4, '0').toUpperCase() : null,
            dec: val,
            lineIndex: i
          });
        }
      }
    }
    return map;
  }, [program]);

  const REG_SET = safeUseMemo(() => new Set([
    'A', 'B', 'C', 'D', 'E', 'H', 'L',
    'AF', 'BC', 'DE', 'HL', 'IX', 'IY', 'SP', 'PC',
    'I', 'R', "AF'", "BC'", "DE'", "HL'"
  ]), []);

  const isTokenResolvable = (tok, cellText) => {
    if (!tok) return false;
    const clean = tok.replace(/^[(),]+|[(),]+$/g, '').trim();
    if (!clean) return false;
    if (symbolTable.has(clean)) return true;
    if (REG_SET.has(clean.toUpperCase())) return true;
    if (/^0x[0-9a-f]+$/i.test(clean) || /^\$[0-9a-f]+$/i.test(clean)) return true;
    if (/^[0-9]+$/.test(clean) && clean.length <= 5) return true;
    return false;
  };

  const resolveTokenInfo = (token, cellText, rowItem, colType) => {
    if (colType === 'addr') {
      const aNum = parseInt(token, 16);
      if (isNaN(aNum)) return null;
      const hex = '0x' + (aNum & 0xFFFF).toString(16).padStart(4, '0').toUpperCase();
      const memBytes = [];
      if (state.memory) {
        for (let i = 0; i < 8; i++) {
          memBytes.push(state.memory[(aNum + i) & 0xFFFF] || 0);
        }
      }
      const hexDump = memBytes.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
      const asciiDump = memBytes.map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('');
      let matchingLabel = null;
      for (const [k, v] of symbolTable.entries()) {
        if (v.type === 'label' && v.addr === aNum) {
          matchingLabel = k;
          break;
        }
      }
      return {
        name: hex,
        category: 'Memory Address',
        badgeColor: '#06b6d4',
        hex: hex,
        dec: aNum,
        detail: matchingLabel ? `Label: ${matchingLabel}:` : undefined,
        memPreview: { addrHex: hex, hexDump, asciiDump }
      };
    }

    const cleanTok = (token || '').replace(/^[(),]+|[(),]+$/g, '').trim();
    if (!cleanTok) return null;

    // 0. Indexed Memory Expression: (IX + OFF_PC_L) or (IY - 1)
    const idxMatch = (cellText || '').match(/^\s*\(\s*(IX|IY)\s*([+-])\s*([^)]+)\s*\),?\s*$/i);
    if (idxMatch) {
      const baseReg = idxMatch[1].toUpperCase();
      const sign = idxMatch[2];
      const offToken = idxMatch[3].trim();
      let offVal = 0;
      let offHex = '0x00';
      let equDef = null;
      if (symbolTable.has(offToken)) {
        const sym = symbolTable.get(offToken);
        offVal = sym.dec !== null && sym.dec !== undefined ? sym.dec : 0;
        offHex = sym.hex || '0x00';
        if (sym.type === 'equ') equDef = `${offToken}: EQU ${sym.raw}`;
      } else if (/^0x[0-9a-f]+$/i.test(offToken)) {
        offVal = parseInt(offToken, 16);
        offHex = offToken;
      } else if (/^[0-9]+$/.test(offToken)) {
        offVal = parseInt(offToken, 10);
        offHex = '0x' + offVal.toString(16).padStart(2, '0').toUpperCase();
      }
      const baseHex = (state.regs && state.regs[baseReg.toLowerCase()]) || '0x0000';
      const baseVal = parseInt(baseHex, 16);
      const effAddr = (baseVal + (sign === '-' ? -offVal : offVal)) & 0xFFFF;
      const effHex = '0x' + effAddr.toString(16).padStart(4, '0').toUpperCase();
      const memVal = (state.memory && state.memory[effAddr]) || 0;
      return {
        name: `(${baseReg} ${sign} ${offToken})`,
        category: 'Indexed Operand',
        badgeColor: '#f97316',
        hex: effHex,
        dec: effAddr,
        definition: equDef,
        detail: `Base ${baseReg} = ${baseHex} | Offset = ${sign}${offVal} (${offHex})`,
        memAtReg: `Memory @ [${effHex}] = 0x${memVal.toString(16).padStart(2, '0').toUpperCase()} (${memVal})`
      };
    }

    // 1. Symbol Table match (Label or EQU)
    if (symbolTable.has(cleanTok)) {
      const sym = symbolTable.get(cleanTok);
      if (sym.type === 'label') {
        const addr = sym.addr;
        const memBytes = [];
        if (state.memory) {
          for (let i = 0; i < 8; i++) {
            memBytes.push(state.memory[(addr + i) & 0xFFFF] || 0);
          }
        }
        const hexDump = memBytes.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
        const asciiDump = memBytes.map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('');
        const targetProg = program.find(p => p.addr && parseInt(p.addr, 16) === addr);
        let targetCode = null;
        if (targetProg) {
          targetCode = `${targetProg.addr}: ${targetProg.mnem || ''} ${targetProg.dest || ''} ${targetProg.src || ''} ${targetProg.comment || ''}`.trim();
        }
        return {
          name: cleanTok,
          category: 'Label / Target Address',
          badgeColor: '#38bdf8',
          hex: sym.hex,
          dec: sym.dec,
          targetCode: targetCode,
          memPreview: { addrHex: sym.hex, hexDump, asciiDump }
        };
      } else if (sym.type === 'equ') {
        return {
          name: cleanTok,
          category: 'Constant (EQU)',
          badgeColor: '#a855f7',
          hex: sym.hex || 'N/A',
          dec: sym.dec !== null && sym.dec !== undefined ? sym.dec : 'N/A',
          definition: `${cleanTok}: EQU ${sym.raw}`
        };
      }
    }

    // 2. 16-bit Register
    const upper = cleanTok.toUpperCase();
    const r16Map = {
      'AF': 'af', 'BC': 'bc', 'DE': 'de', 'HL': 'hl',
      'IX': 'ix', 'IY': 'iy', 'SP': 'sp', 'PC': 'pc'
    };
    if (r16Map[upper]) {
      const key = r16Map[upper];
      const valHex = (state.regs && state.regs[key]) || '0x0000';
      const valNum = parseInt(valHex, 16);
      const hi = (valNum >> 8) & 0xFF;
      const lo = valNum & 0xFF;
      const memVal = (state.memory && state.memory[valNum]) || 0;
      const flags = state.flags || {};
      return {
        name: upper,
        category: '16-bit Register',
        badgeColor: '#22c55e',
        hex: valHex,
        dec: valNum,
        detail: upper === 'AF'
          ? `A: 0x${hi.toString(16).padStart(2, '0').toUpperCase()} | Flags: S=${flags.s || 0} Z=${flags.z || 0} H=${flags.h || 0} C=${flags.c || 0}`
          : `${upper[0]}: 0x${hi.toString(16).padStart(2, '0').toUpperCase()} | ${upper[1]}: 0x${lo.toString(16).padStart(2, '0').toUpperCase()}`,
        memAtReg: `[${upper}] = [${valHex}] -> 0x${memVal.toString(16).padStart(2, '0').toUpperCase()} (${memVal})`
      };
    }

    // 3. 8-bit Register
    const r8Map = { 'A': 'af', 'B': 'bc', 'C': 'bc', 'D': 'de', 'E': 'de', 'H': 'hl', 'L': 'hl' };
    if (r8Map[upper]) {
      const parentKey = r8Map[upper];
      const parentVal = parseInt((state.regs && state.regs[parentKey]) || '0', 16);
      const isHigh = ['A', 'B', 'D', 'H'].includes(upper);
      const val8 = isHigh ? ((parentVal >> 8) & 0xFF) : (parentVal & 0xFF);
      return {
        name: upper,
        category: '8-bit Register',
        badgeColor: '#10b981',
        hex: '0x' + val8.toString(16).padStart(2, '0').toUpperCase(),
        dec: val8,
        binary: '0b' + val8.toString(2).padStart(8, '0')
      };
    }

    // 4. Immediate Number / Hex
    let immVal = null;
    if (/^0x[0-9a-f]+$/i.test(cleanTok)) immVal = parseInt(cleanTok, 16);
    else if (/^\$[0-9a-f]+$/i.test(cleanTok)) immVal = parseInt(cleanTok.slice(1), 16);
    else if (/^[0-9]+$/.test(cleanTok)) immVal = parseInt(cleanTok, 10);

    if (immVal !== null) {
      const hex = '0x' + immVal.toString(16).toUpperCase();
      return {
        name: cleanTok,
        category: 'Immediate Value',
        badgeColor: '#eab308',
        hex: hex,
        dec: immVal,
        binary: immVal < 256 ? '0b' + immVal.toString(2).padStart(8, '0') : undefined
      };
    }

    return null;
  };

  const handleTokenMouseEnter = (token, cellText, rowItem, e, colType) => {
    const info = resolveTokenInfo(token, cellText, rowItem, colType);
    if (!info) return;
    setTooltip({
      ...info,
      x: e.clientX + 16,
      y: e.clientY + 16
    });
  };

  const handleMouseMove = (e) => {
    setTooltip(prev => {
      if (!prev) return null;
      return {
        ...prev,
        x: e.clientX + 16,
        y: e.clientY + 16
      };
    });
  };

  const handleMouseLeave = () => {
    setTooltip(null);
  };

  const renderInteractiveCell = (cellText, colType, rowItem, isCur) => {
    if (!cellText) return '';
    const text = String(cellText);

    if (colType === 'addr') {
      const aNum = parseInt(text, 16);
      if (!isNaN(aNum)) {
        return React.createElement('span', {
          title: 'Hover to inspect memory at address',
          onMouseEnter: (e) => handleTokenMouseEnter(text, text, rowItem, e, 'addr'),
          onMouseMove: handleMouseMove,
          onMouseLeave: handleMouseLeave,
          style: {
            cursor: 'help',
            borderBottom: '1px dotted rgba(56, 189, 248, 0.4)'
          }
        }, text);
      }
      return text;
    }

    const parts = text.split(/([A-Za-z_][A-Za-z0-9_]*|\$[0-9A-Fa-f]+|0x[0-9A-Fa-f]+|\b[0-9]+\b)/g);
    return parts.map((part, idx) => {
      if (!part) return null;
      const isResolvable = isTokenResolvable(part, text);
      if (!isResolvable) {
        return part;
      }
      return React.createElement('span', {
        key: idx,
        onMouseEnter: (e) => handleTokenMouseEnter(part, text, rowItem, e, colType),
        onMouseMove: handleMouseMove,
        onMouseLeave: handleMouseLeave,
        style: {
          cursor: 'help',
          borderBottom: '1px dotted rgba(56, 189, 248, 0.7)',
          transition: 'all 0.15s ease'
        }
      }, part);
    });
  };

  const getInitialWidths = () => {
    if (props.params && props.params.colWidths) {
      return { ...DEFAULT_COL_WIDTHS, ...props.params.colWidths };
    }
    if (typeof localStorage !== 'undefined') {
      try {
        const saved = JSON.parse(localStorage.getItem('fbb_rct_code_view_col_widths') || '{}');
        if (saved && typeof saved === 'object' && Object.keys(saved).length > 0) {
          return { ...DEFAULT_COL_WIDTHS, ...saved };
        }
      } catch (e) {}
    }
    return DEFAULT_COL_WIDTHS;
  };

  const [colWidths, setColWidths] = useState(getInitialWidths);
  const [resizingCol, setResizingCol] = useState(null);
  const resizeInfoRef = useRef({ colKey: null, startX: 0, startWidth: 0 });
  const colWidthsRef = useRef(colWidths);
  colWidthsRef.current = colWidths;

  const saveWidths = (newWidths) => {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('fbb_rct_code_view_col_widths', JSON.stringify(newWidths));
      } catch (e) {}
    }
    if (props.api && typeof props.api.updateParameters === 'function') {
      try {
        props.api.updateParameters({ ...(props.params || {}), colWidths: newWidths });
      } catch (e) {}
    }
  };

  const startResize = (colKey, e) => {
    e.preventDefault();
    e.stopPropagation();
    setResizingCol(colKey);
    resizeInfoRef.current = {
      colKey,
      startX: e.clientX,
      startWidth: colWidthsRef.current[colKey] || DEFAULT_COL_WIDTHS[colKey] || 60
    };

    const handleMouseMove = (moveEvent) => {
      const { colKey, startX, startWidth } = resizeInfoRef.current;
      if (!colKey) return;
      const delta = moveEvent.clientX - startX;
      const newWidth = Math.max(28, startWidth + delta);
      setColWidths(prev => {
        const next = { ...prev, [colKey]: newWidth };
        colWidthsRef.current = next;
        return next;
      });
    };

    const handleMouseUp = (upEvent) => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      setResizingCol(null);
      const { colKey, startX, startWidth } = resizeInfoRef.current;
      if (colKey) {
        const delta = upEvent.clientX - startX;
        const finalWidth = Math.max(28, startWidth + delta);
        const next = { ...colWidthsRef.current, [colKey]: finalWidth };
        colWidthsRef.current = next;
        setColWidths(next);
        saveWidths(next);
      }
      resizeInfoRef.current = { colKey: null, startX: 0, startWidth: 0 };
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  useEffect(() => {
    if (!activeRowRef.current || !tableContainerRef.current) return;
    const container = tableContainerRef.current;
    const activeRow = activeRowRef.current;

    const thead = container.querySelector('thead');
    const theadHeight = thead ? thead.offsetHeight : 26;
    const rowHeight = activeRow.offsetHeight || 24;
    const clientHeight = container.clientHeight;
    const scrollHeight = container.scrollHeight;
    const currentScrollTop = container.scrollTop;

    const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
    const visibleHeight = Math.max(rowHeight, clientHeight - theadHeight);

    // Limit margin so top and bottom margins never overlap even in small panes
    const maxMarginPx = Math.max(0, Math.floor((visibleHeight - rowHeight) / 2));
    const marginPx = Math.min(scrollMargin * rowHeight, maxMarginPx);

    const rowTop = activeRow.offsetTop;
    const rowBottom = rowTop + rowHeight;

    const minVisibleTop = currentScrollTop + theadHeight + marginPx;
    const maxVisibleBottom = currentScrollTop + clientHeight - marginPx;

    let targetScrollTop = currentScrollTop;

    if (rowTop < minVisibleTop) {
      targetScrollTop = rowTop - theadHeight - marginPx;
    } else if (rowBottom > maxVisibleBottom) {
      targetScrollTop = rowBottom - clientHeight + marginPx;
    }

    // Clamp to [0, maxScrollTop] so PC reaches top edge (PC=0) and bottom edge (HALT) seamlessly
    targetScrollTop = Math.max(0, Math.min(maxScrollTop, targetScrollTop));

    if (Math.abs(targetScrollTop - currentScrollTop) > 1) {
      const isFast = state.isRunning || Math.abs(targetScrollTop - currentScrollTop) > 300;
      container.scrollTo({
        top: targetScrollTop,
        behavior: isFast ? 'auto' : 'smooth'
      });
    }
  }, [currentPc, scrollMargin, state.isRunning]);

  const totalTableWidth = Object.values(colWidths).reduce((a, b) => a + b, 0);

  return React.createElement(
    'div',
    { style: S.container },

    React.createElement('div', { style: S.header },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
        React.createElement('span', null, 'Disassembly View'),
        React.createElement('button', {
          title: 'Reset column widths to default (Addr:48, Bytes:58, Label:140, ...)',
          onClick: () => {
            setColWidths(DEFAULT_COL_WIDTHS);
            colWidthsRef.current = DEFAULT_COL_WIDTHS;
            saveWidths(DEFAULT_COL_WIDTHS);
          },
          style: {
            background: 'transparent',
            border: '1px solid #334155',
            color: '#94a3b8',
            borderRadius: '3px',
            padding: '1px 5px',
            fontSize: '10px',
            cursor: 'pointer'
          }
        }, 'Reset Cols'),
        React.createElement('div', {
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            background: '#0f172a',
            border: '1px solid #334155',
            borderRadius: '3px',
            padding: '1px 5px',
            fontSize: '10px',
            color: '#94a3b8'
          },
          title: 'Remaining lines kept visible ahead/behind cursor before scrolling begins (0: edge scroll, 1-20: margin)'
        },
          React.createElement('span', null, 'Margin:'),
          React.createElement('input', {
            type: 'number',
            min: 0,
            max: 20,
            value: scrollMargin,
            onChange: (e) => {
              const val = Math.max(0, Math.min(20, parseInt(e.target.value, 10) || 0));
              setScrollMargin(val);
              saveScrollMargin(val);
            },
            style: {
              width: '28px',
              background: '#1e293b',
              color: '#38bdf8',
              border: '1px solid #475569',
              borderRadius: '2px',
              padding: '0 2px',
              fontSize: '10px',
              textAlign: 'center',
              outline: 'none',
              fontFamily: 'monospace'
            }
          }),
          React.createElement('span', null, 'lines')
        )
      ),
      state.isTimeTraveling && React.createElement('span', {
        style: { background: '#f59e0b', color: '#000', padding: '1px 6px', borderRadius: '3px', fontSize: '10px', fontWeight: 'bold' }
      }, '⏱ TIME-TRAVEL'),
      React.createElement('span', { style: { color: '#38bdf8', fontFamily: 'monospace' } }, `PC: 0x${currentPc}`)
    ),

    React.createElement('style', null, `
      .bp-gutter-cell:hover .bp-ghost {
        opacity: 0.5 !important;
        background-color: #e51400 !important;
      }
      .bp-gutter-cell {
        position: relative;
      }
    `),

    React.createElement('div', {
      ref: tableContainerRef,
      style: { ...S.content, background: '#0f131a', fontFamily: 'monospace', overflowX: 'auto', overflowY: 'auto' }
    },
      React.createElement('table', { style: { width: '100%', minWidth: `${totalTableWidth}px`, borderCollapse: 'collapse', fontSize: '11px', tableLayout: 'fixed' } },
        React.createElement('thead', null,
          React.createElement('tr', { style: { color: '#64748b', borderBottom: '1px solid #1e293b', background: '#131822', position: 'sticky', top: 0, zIndex: 5 } },
            COLUMNS.map(col => React.createElement('th', {
              key: col.key,
              style: {
                width: `${colWidths[col.key]}px`,
                minWidth: `${colWidths[col.key]}px`,
                maxWidth: `${colWidths[col.key]}px`,
                padding: col.key === 'bp' ? '5px 0' : '5px 6px',
                textAlign: col.key === 'bp' ? 'center' : 'left',
                position: 'relative',
                boxSizing: 'border-box',
                userSelect: 'none',
                overflow: 'hidden'
              }
            },
              React.createElement('span', {
                style: { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: col.key === 'bp' ? '#475569' : '#64748b' },
                title: col.key === 'bp' ? 'Breakpoints (Click in row to toggle)' : undefined
              }, col.key === 'bp' ? '●' : col.label),
              col.key !== 'bp' && React.createElement('div', {
                title: 'Drag to adjust column width',
                onMouseDown: (e) => startResize(col.key, e),
                style: {
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  bottom: 0,
                  width: '6px',
                  cursor: 'col-resize',
                  zIndex: 10,
                  background: resizingCol === col.key ? '#38bdf8' : 'transparent',
                  borderRight: resizingCol === col.key ? '2px solid #38bdf8' : '1px solid #2d3748'
                }
              })
            ))
          )
        ),
        React.createElement('tbody', null,
          program.map((p, idx) => {
            if (p.isComment) {
              const isHeader = p.comment && p.comment.includes('=====');
              return React.createElement('tr', {
                key: idx,
                style: {
                  background: isHeader ? '#1a2234' : 'transparent',
                  color: isHeader ? '#38bdf8' : '#64748b',
                  fontStyle: 'italic',
                  fontWeight: isHeader ? 'bold' : 'normal',
                  borderBottom: isHeader ? '1px solid #1e293b' : 'none'
                }
              },
                React.createElement('td', { style: { padding: '2px 6px', color: '#475569' } }, ''),
                React.createElement('td', { colSpan: 7, style: { padding: '2px 6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, p.comment || p.mnem || '')
              );
            }
            if (p.isLabel) {
              const isBpSet = !!findPcBreakpoint(state.breakpoints, p.addr);
              return React.createElement('tr', {
                key: idx,
                style: { background: 'transparent', color: '#38bdf8', fontWeight: 'bold' }
              },
                React.createElement('td', { style: { padding: '3px 6px', color: '#475569' } }, renderInteractiveCell(p.addr || '', 'addr', p, false)),
                React.createElement('td', {
                  className: 'bp-gutter-cell',
                  style: {
                    width: `${colWidths.bp || 22}px`,
                    maxWidth: `${colWidths.bp || 22}px`,
                    minWidth: `${colWidths.bp || 22}px`,
                    padding: '3px 0',
                    textAlign: 'center',
                    verticalAlign: 'middle',
                    cursor: p.addr ? 'pointer' : 'default',
                    userSelect: 'none'
                  },
                  onClick: p.addr ? (e) => { e.stopPropagation(); togglePcBreakpoint(p.addr); } : undefined,
                  title: p.addr ? (isBpSet ? `Breakpoint at 0x${p.addr} (Click to remove)` : `Click to set Breakpoint at 0x${p.addr}`) : undefined
                },
                  isBpSet ? React.createElement('div', {
                    style: {
                      width: '9px',
                      height: '9px',
                      borderRadius: '50%',
                      backgroundColor: '#e51400',
                      boxShadow: '0 0 6px #e51400',
                      margin: '0 auto',
                      transition: 'all 0.12s ease'
                    }
                  }) : (p.addr ? React.createElement('div', {
                    className: 'bp-ghost',
                    style: {
                      width: '9px',
                      height: '9px',
                      borderRadius: '50%',
                      border: '1px solid transparent',
                      margin: '0 auto',
                      opacity: 0,
                      transition: 'opacity 0.15s ease'
                    }
                  }) : null)
                ),
                React.createElement('td', { colSpan: 6, style: { padding: '3px 6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, renderInteractiveCell(p.label || '', 'label', p, false))
              );
            }
            const isCur = p.addr && p.addr === currentPc;
            const isBpSet = !!findPcBreakpoint(state.breakpoints, p.addr);
            return React.createElement('tr', {
              key: idx,
              ref: isCur ? activeRowRef : null,
              style: {
                background: isCur ? '#3f3810' : 'transparent',
                borderLeft: isCur ? '3px solid #facc15' : '3px solid transparent',
                color: isCur ? '#facc15' : '#cbd5e1'
              }
            },
              React.createElement('td', { style: { width: `${colWidths.addr}px`, maxWidth: `${colWidths.addr}px`, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '4px 6px', color: isCur ? '#fde047' : '#64748b' } }, renderInteractiveCell(p.addr, 'addr', p, isCur)),
              React.createElement('td', {
                className: 'bp-gutter-cell',
                style: {
                  width: `${colWidths.bp || 22}px`,
                  maxWidth: `${colWidths.bp || 22}px`,
                  minWidth: `${colWidths.bp || 22}px`,
                  padding: '4px 0',
                  textAlign: 'center',
                  verticalAlign: 'middle',
                  cursor: p.addr ? 'pointer' : 'default',
                  userSelect: 'none'
                },
                onClick: p.addr ? (e) => { e.stopPropagation(); togglePcBreakpoint(p.addr); } : undefined,
                title: p.addr ? (isBpSet ? `Breakpoint at 0x${p.addr} (Click to remove)` : `Click to set Breakpoint at 0x${p.addr}`) : undefined
              },
                isBpSet ? React.createElement('div', {
                  style: {
                    width: '9px',
                    height: '9px',
                    borderRadius: '50%',
                    backgroundColor: '#e51400',
                    boxShadow: '0 0 6px #e51400',
                    margin: '0 auto',
                    transition: 'all 0.12s ease'
                  }
                }) : (p.addr ? React.createElement('div', {
                  className: 'bp-ghost',
                  style: {
                    width: '9px',
                    height: '9px',
                    borderRadius: '50%',
                    border: '1px solid transparent',
                    margin: '0 auto',
                    opacity: 0,
                    transition: 'opacity 0.15s ease'
                  }
                }) : null)
              ),
              React.createElement('td', { style: { width: `${colWidths.bytes}px`, maxWidth: `${colWidths.bytes}px`, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '4px 6px', color: '#94a3b8' } }, p.bytes),
              React.createElement('td', { style: { width: `${colWidths.label}px`, maxWidth: `${colWidths.label}px`, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '4px 6px', color: '#38bdf8', fontWeight: 'bold' } }, renderInteractiveCell(p.label || '', 'label', p, isCur)),
              React.createElement('td', { style: { width: `${colWidths.mnem}px`, maxWidth: `${colWidths.mnem}px`, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '4px 6px', color: isCur ? '#fde047' : '#4ade80', fontWeight: 'bold' } }, p.mnem),
              React.createElement('td', { style: { width: `${colWidths.dest}px`, maxWidth: `${colWidths.dest}px`, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '4px 6px', color: isCur ? '#fef08a' : '#facc15' } }, renderInteractiveCell(p.dest || '', 'dest', p, isCur)),
              React.createElement('td', { style: { width: `${colWidths.src}px`, maxWidth: `${colWidths.src}px`, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '4px 6px', color: isCur ? '#fed7aa' : '#fb923c' } }, renderInteractiveCell(p.src || '', 'src', p, isCur)),
              React.createElement('td', { style: { width: `${colWidths.comment}px`, maxWidth: `${colWidths.comment}px`, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '4px 6px', color: '#64748b', fontStyle: 'italic' } }, p.comment || '')
            );
          })
        )
      )
    ),

    // Floating Symbol & Operand Inspector Tooltip
    tooltip && React.createElement('div', {
      style: {
        position: 'fixed',
        left: `${typeof window !== 'undefined' && tooltip.x + 320 > window.innerWidth ? Math.max(10, tooltip.x - 340) : tooltip.x}px`,
        top: `${typeof window !== 'undefined' && tooltip.y + 220 > window.innerHeight ? Math.max(10, tooltip.y - 230) : tooltip.y}px`,
        zIndex: 9999,
        pointerEvents: 'none',
        backgroundColor: '#0f172a',
        border: `1px solid ${tooltip.badgeColor || '#38bdf8'}`,
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.7), 0 8px 10px -6px rgba(0, 0, 0, 0.7)',
        borderRadius: '6px',
        padding: '8px 12px',
        fontSize: '11px',
        lineHeight: '1.4',
        fontFamily: 'monospace',
        color: '#e2e8f0',
        maxWidth: '340px',
        minWidth: '240px',
        boxSizing: 'border-box'
      }
    },
      React.createElement('div', {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          borderBottom: '1px solid #1e293b',
          paddingBottom: '4px',
          marginBottom: '6px'
        }
      },
        React.createElement('span', { style: { fontWeight: 'bold', fontSize: '12px', color: '#f8fafc' } }, tooltip.name),
        React.createElement('span', {
          style: {
            fontSize: '9px',
            fontWeight: 'bold',
            padding: '1px 6px',
            borderRadius: '3px',
            color: '#fff',
            backgroundColor: tooltip.badgeColor || '#38bdf8'
          }
        }, tooltip.category)
      ),
      tooltip.hex && React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '2px' } },
        React.createElement('span', { style: { color: '#94a3b8' } }, 'Resolved Value:'),
        React.createElement('span', { style: { color: '#facc15', fontWeight: 'bold' } }, `${tooltip.hex} (${tooltip.dec})`)
      ),
      tooltip.binary && React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '2px' } },
        React.createElement('span', { style: { color: '#94a3b8' } }, 'Binary:'),
        React.createElement('span', { style: { color: '#38bdf8' } }, tooltip.binary)
      ),
      tooltip.definition && React.createElement('div', {
        style: {
          color: '#c084fc',
          fontStyle: 'italic',
          marginTop: '4px',
          borderTop: '1px dashed #334155',
          paddingTop: '4px'
        }
      }, tooltip.definition),
      tooltip.detail && React.createElement('div', {
        style: { color: '#94a3b8', fontSize: '10px', marginTop: '3px' }
      }, tooltip.detail),
      tooltip.memAtReg && React.createElement('div', {
        style: { color: '#4ade80', fontSize: '10px', marginTop: '3px' }
      }, tooltip.memAtReg),
      tooltip.targetCode && React.createElement('div', {
        style: {
          marginTop: '4px',
          borderTop: '1px dashed #334155',
          paddingTop: '4px',
          color: '#fde047',
          fontSize: '10px'
        }
      },
        React.createElement('span', { style: { color: '#94a3b8' } }, 'Target: '),
        tooltip.targetCode
      ),
      tooltip.memPreview && React.createElement('div', {
        style: {
          marginTop: '6px',
          borderTop: '1px solid #1e293b',
          paddingTop: '4px',
          background: '#090d16',
          padding: '4px 6px',
          borderRadius: '4px'
        }
      },
        React.createElement('div', { style: { color: '#94a3b8', fontSize: '9px', marginBottom: '2px' } }, `Memory @ [${tooltip.memPreview.addrHex}]:`),
        React.createElement('div', { style: { color: '#38bdf8', fontSize: '10px', letterSpacing: '0.5px' } }, tooltip.memPreview.hexDump),
        React.createElement('div', { style: { color: '#a7f3d0', fontSize: '10px', marginTop: '2px' } }, `ASCII: "${tooltip.memPreview.asciiDump}"`)
      )
    )
  );
}
