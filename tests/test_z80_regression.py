#!/usr/bin/env python3
# @intent:responsibility Automated regression test suite covering ED instructions, multi-step memory Undo, asm_to_program.py, RCT-5, and CIP-3
"""Automated regression assertion suite for RetroCoreTracer-FBB (RCT-1, 2, 3, 4, 6)."""
import json
import os
import socket
import subprocess
import sys
import tempfile
import time

RCT_ROOT = "/workspaces/RetroCoreTracer-FBB"
DAEMON_BIN = os.path.join(RCT_ROOT, "bin", "rct_z80_daemon")
ASM_TOOL = os.path.join(RCT_ROOT, "scripts", "asm_to_program.py")


def make_intel_hex(segments):
    """Build Intel HEX string from list of (addr, bytes_list) segments."""
    lines = []
    for addr, data in segments:
        offset = 0
        while offset < len(data):
            chunk = data[offset:offset + 16]
            a = addr + offset
            rec = [len(chunk), (a >> 8) & 0xFF, a & 0xFF, 0x00] + list(chunk)
            csum = (-sum(rec)) & 0xFF
            lines.append(":" + "".join(f"{b:02X}" for b in rec + [csum]))
            offset += len(chunk)
    lines.append(":00000001FF")
    return "\n".join(lines) + "\n"


def send_cmd(sock, cmd):
    sock.sendall((json.dumps({"cmd": cmd}) + "\n").encode("utf-8"))
    data = b""
    while b"\n" not in data:
        chunk = sock.recv(4096)
        if not chunk:
            raise RuntimeError(f"Daemon closed socket during cmd={cmd}")
        data += chunk
    return json.loads(data.split(b"\n", 1)[0].decode("utf-8"))


def parse_hex(val):
    return int(val, 16)


def test_ed_instructions_and_backstep_registers():
    print("[TEST 1] Z80 ED LD (nn),dd / LD dd,(nn) / RETI / prefix_ed / backstep over UNIX socket...")
    # Program:
    # 0000: 11 34 12     LD DE, 0x1234
    # 0003: ED 53 00 20  LD (0x2000), DE
    # 0007: ED 4B 00 20  LD BC, (0x2000)   <- RCT-1 & RCT-2
    # 000B: 3A 00 20     LD A, (0x2000)    <- proves LD BC,(nn) didn't overwrite RAM
    # 000E: 3E 55        LD A, 0x55
    # 0010: 32 02 20     LD (0x2002), A    <- memory write 1
    # 0013: 3E AA        LD A, 0xAA
    # 0015: 32 03 20     LD (0x2003), A    <- memory write 2
    # 0018: 31 00 30     LD SP, 0x3000
    # 001B: CD 24 00     CALL 0x0024
    # 001E: 26 77        LD H, 0x77        <- proves RETI returned and cleared prefix_ed
    # 0020: 76           HALT
    # 0024: ED 4D        RETI              <- RCT-2
    code = [
        0x11, 0x34, 0x12,
        0xED, 0x53, 0x00, 0x20,
        0xED, 0x4B, 0x00, 0x20,
        0x3A, 0x00, 0x20,
        0x3E, 0x55,
        0x32, 0x02, 0x20,
        0x3E, 0xAA,
        0x32, 0x03, 0x20,
        0x31, 0x00, 0x30,
        0xCD, 0x24, 0x00,
        0x26, 0x77,
        0x76,
    ]
    reti = [0xED, 0x4D]
    init_ram = [0x00, 0x00, 0x11, 0x22]

    with tempfile.TemporaryDirectory(prefix="rct_regtest_") as tmp:
        hex_path = os.path.join(tmp, "ed_test.hex")
        sock_path = os.path.join(tmp, "z80.sock")
        with open(hex_path, "w", encoding="utf-8") as f:
            f.write(make_intel_hex([(0x0000, code), (0x0024, reti), (0x2000, init_ram)]))

        proc = subprocess.Popen(
            [DAEMON_BIN, "--hex", hex_path, "--socket", sock_path],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        try:
            for _ in range(50):
                if os.path.exists(sock_path):
                    break
                time.sleep(0.05)
            assert os.path.exists(sock_path), "rct_z80_daemon failed to create socket"

            with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
                s.settimeout(5.0)
                s.connect(sock_path)

                history = [send_cmd(s, "state")]
                for _ in range(25):
                    st = send_cmd(s, "step")
                    history.append(st)
                    if st["halted"]:
                        break

                final = history[-1]
                assert final["halted"], f"Expected CPU to HALT cleanly, stuck at {final}"
                regs = final["registers"]
                de = parse_hex(regs["de"])
                bc = parse_hex(regs["bc"])
                af = parse_hex(regs["af"])
                hl = parse_hex(regs["hl"])
                assert de == 0x1234, f"Expected DE=0x1234, got {hex(de)}"
                assert bc == 0x1234, f"RCT-1 FAILED: Expected BC=0x1234 from LD BC,(0x2000), got {hex(bc)}"
                assert (af >> 8) == 0xAA, f"Expected final A=0xAA, got {hex(af >> 8)}"
                assert (hl >> 8) == 0x77, f"RCT-2 FAILED: Expected H=0x77 after RETI, got {hex(hl >> 8)}"

                # Check intermediate step after LD A, (0x2000) confirms RAM[0x2000] == 0x34
                ld_a_steps = [h for h in history if parse_hex(h["pc"]) == 0x000E]
                assert ld_a_steps, f"Did not reach PC=0x000E; PCs={[h['pc'] for h in history]}"
                a_after_ld = parse_hex(ld_a_steps[0]["registers"]["af"]) >> 8
                assert a_after_ld == 0x34, f"RCT-1 FAILED: Expected RAM[0x2000]=0x34 read into A, got {hex(a_after_ld)}"

                # Check consecutive backsteps restore PC/registers accurately
                for back_n in (1, 2, 3, 4):
                    expected = history[-1 - back_n]
                    got = send_cmd(s, "backstep")
                    assert got["pc"] == expected["pc"], (
                        f"Backstep #{back_n} PC mismatch: expected {expected['pc']}, got {got['pc']}"
                    )
                    assert got["registers"]["af"] == expected["registers"]["af"], (
                        f"Backstep #{back_n} AF mismatch: expected {expected['registers']['af']}, got {got['registers']['af']}"
                    )
                print("  ✓ RCT-1, RCT-2, and consecutive backstep register undo PASSED")
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proc.kill()


def test_snapshot_history_multistep_memory_undo():
    print("[TEST 2] SnapshotHistory current_checkpoint() multi-step memory_undo (RCT-3)...")
    cpp_src = r"""
#include <cassert>
#include <iostream>
#include <map>
#include "snapshot_history.hpp"

int main() {
    std::map<uint16_t, uint8_t> mem;
    mem[0x2002] = 0x11;
    mem[0x2003] = 0x22;

    SnapshotHistory hist;
    CpuSnapshot s0; s0.step_count = 0; s0.pc = 0x0000;
    hist.push(s0);

    // Step 1 writes 0x55 to 0x2002 (old 0x11)
    CpuSnapshot s1; s1.step_count = 1; s1.pc = 0x0013;
    s1.memory_undo.emplace_back(0x2002, mem[0x2002]);
    mem[0x2002] = 0x55;
    hist.push(s1);

    // Step 2 writes 0xAA to 0x2003 (old 0x22)
    CpuSnapshot s2; s2.step_count = 2; s2.pc = 0x0018;
    s2.memory_undo.emplace_back(0x2003, mem[0x2003]);
    mem[0x2003] = 0xAA;
    hist.push(s2);

    auto do_backstep = [&]() {
        assert(hist.can_undo());
        const auto& curr = hist.current_checkpoint();
        for (auto it = curr.memory_undo.rbegin(); it != curr.memory_undo.rend(); ++it) {
            mem[it->first] = it->second;
        }
        auto target = hist.peek_undo_target();
        CpuSnapshot bs = target;
        bs.memory_undo.clear(); // real capture_snapshot() starts with empty memory_undo
        bs.executed_mnemonic = "BACKSTEP"; // empty memory_undo in appended history_ entry
        hist.record_backstep(bs);
        return target;
    };

    auto t1 = do_backstep();
    assert(t1.pc == 0x0013);
    assert(mem[0x2003] == 0x22 && "1st backstep failed to restore 0x2003");
    assert(mem[0x2002] == 0x55 && "1st backstep prematurely reverted 0x2002");

    // On 2nd consecutive backstep, history_.current().memory_undo is EMPTY;
    // current_checkpoint() must supply s1.memory_undo to revert 0x2002 -> 0x11.
    assert(hist.current().memory_undo.empty());
    auto t2 = do_backstep();
    assert(t2.pc == 0x0000);
    assert(mem[0x2002] == 0x11 && "RCT-3 FAILED: 2nd backstep failed to restore 0x2002!");
    std::cout << "  ✓ RCT-3 current_checkpoint() multi-step memory_undo PASSED\n";
    return 0;
}
"""
    with tempfile.TemporaryDirectory(prefix="rct_hist_test_") as tmp:
        src_path = os.path.join(tmp, "test_hist.cpp")
        bin_path = os.path.join(tmp, "test_hist")
        with open(src_path, "w", encoding="utf-8") as f:
            f.write(cpp_src)
        subprocess.run(
            ["g++", "-std=c++17", "-I" + os.path.join(RCT_ROOT, "src"), src_path, "-o", bin_path],
            check=True,
        )
        res = subprocess.run([bin_path], capture_output=True, text=True, check=True)
        print(res.stdout.strip())


def test_asm_to_program_include_and_cleanup():
    print("[TEST 3] asm_to_program.py ORG/EQU/relative INCLUDE & temp cleanup (RCT-6)...")
    with tempfile.TemporaryDirectory(prefix="rct_asmtest_") as tmp:
        inc_path = os.path.join(tmp, "defs.inc")
        asm_path = os.path.join(tmp, "main.asm")
        hex_path = os.path.join(tmp, "main.hex")
        json_path = os.path.join(tmp, "main.json")
        with open(inc_path, "w", encoding="utf-8") as f:
            f.write("MAGIC_VAL: EQU $42\n")
        with open(asm_path, "w", encoding="utf-8") as f:
            f.write(
                "    ORG $0000\n"
                '    INCLUDE "defs.inc"\n'
                "START:\n"
                "    LD A, MAGIC_VAL\n"
                "    HALT\n"
            )
        before_tmp = {n for n in os.listdir("/tmp") if n.startswith("_rct_")}
        res = subprocess.run(
            ["python3", ASM_TOOL, asm_path, hex_path, json_path],
            capture_output=True,
            text=True,
        )
        assert res.returncode == 0, f"asm_to_program.py failed:\n{res.stdout}\n{res.stderr}"
        assert os.path.exists(hex_path) and os.path.exists(json_path)
        with open(json_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        assert len(data["program"]) > 0, "Generated JSON program is empty"
        directives = [p for p in data["program"] if p.get("isComment") and p.get("mnem")]
        assert directives, (
            f"Expected directive row (ORG/INCLUDE/EQU) in program listing, got: {data['program']}"
        )
        # Sanity-check parse_intel_hex returns indexable bytearray (no .get crash on pasmo fallback)
        sys.path.insert(0, os.path.join(RCT_ROOT, "scripts"))
        import hex_to_program
        mem, min_a, _max_a = hex_to_program.parse_intel_hex(hex_path)
        assert isinstance(mem[min_a], int), f"Expected int byte from bytearray index, got {type(mem[min_a])}"
        after_tmp = {n for n in os.listdir("/tmp") if n.startswith("_rct_")}
        assert after_tmp == before_tmp, f"Leaked temp files in /tmp: {after_tmp - before_tmp}"
        print("  ✓ RCT-6 relative INCLUDE, listing output, and zero /tmp/_rct_* leaks PASSED")


def test_rct5_alu_ix_and_reti_iff():
    print("[TEST 4] Z80 RCT-5: SBC H-flag, LD H/L,(IX+d) preserves IX, RETI restores IFF1/IFF2...")
    # Program:
    # 0000: 37           SCF              ; C = 1
    # 0001: 3E 10        LD A, 0x10
    # 0003: DE 0F        SBC A, 0x0F      ; 0x10 - 0x0F - 1 = 0x00, H MUST be 1 (borrow from bit 4!)
    # 0005: DD 21 00 20  LD IX, 0x2000
    # 0009: 26 AA        LD H, 0xAA
    # 000B: 2E BB        LD L, 0xBB
    # 000D: DD 74 00     LD (IX+0), H     ; writes real H (0xAA) to 0x2000 (not IXH!)
    # 0010: DD 75 01     LD (IX+1), L     ; writes real L (0xBB) to 0x2001 (not IXL!)
    # 0013: 26 00        LD H, 0x00
    # 0015: 2E 00        LD L, 0x00
    # 0017: DD 66 00     LD H, (IX+0)     ; loads H = 0xAA WITHOUT modifying IX!
    # 001A: DD 6E 01     LD L, (IX+1)     ; loads L = 0xBB WITHOUT modifying IX!
    # 001D: 31 00 30     LD SP, 0x3000
    # 0020: FB           EI               ; IFF1 = 1, IFF2 = 1
    # 0021: CD 2A 00     CALL 0x002A
    # 0024: ED 57        LD A, I          ; P/V flag reflects IFF2
    # 0026: 76           HALT
    # 002A: ED 4D        RETI
    code = [
        0x37,
        0x3E, 0x10,
        0xDE, 0x0F,
        0xDD, 0x21, 0x00, 0x20,
        0x26, 0xAA,
        0x2E, 0xBB,
        0xDD, 0x74, 0x00,
        0xDD, 0x75, 0x01,
        0x26, 0x00,
        0x2E, 0x00,
        0xDD, 0x66, 0x00,
        0xDD, 0x6E, 0x01,
        0x31, 0x00, 0x30,
        0xFB,
        0xCD, 0x2A, 0x00,
        0xED, 0x57,
        0x76,
    ]
    reti = [0xED, 0x4D]

    with tempfile.TemporaryDirectory(prefix="rct_rct5_") as tmp:
        hex_path = os.path.join(tmp, "rct5.hex")
        sock_path = os.path.join(tmp, "z80.sock")
        with open(hex_path, "w", encoding="utf-8") as f:
            f.write(make_intel_hex([(0x0000, code), (0x002A, reti), (0x2000, [0x00, 0x00])]))

        proc = subprocess.Popen(
            [DAEMON_BIN, "--hex", hex_path, "--socket", sock_path],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        try:
            for _ in range(50):
                if os.path.exists(sock_path):
                    break
                time.sleep(0.05)
            assert os.path.exists(sock_path), "rct_z80_daemon failed to create socket"

            with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
                s.settimeout(5.0)
                s.connect(sock_path)

                history = [send_cmd(s, "state")]
                for _ in range(30):
                    st = send_cmd(s, "step")
                    history.append(st)
                    if st["halted"]:
                        break

                final = history[-1]
                assert final["halted"], f"Expected CPU to HALT cleanly, stuck at {final}"

                sbc_steps = [h for h in history if parse_hex(h["pc"]) == 0x0005]
                assert sbc_steps, f"Did not reach PC=0x0005 after SBC A, 0x0F; PCs={[h['pc'] for h in history]}"
                sbc_st = sbc_steps[0]
                assert (parse_hex(sbc_st["registers"]["af"]) >> 8) == 0x00, f"SBC result wrong: {sbc_st}"
                assert sbc_st["flags"]["h"] == 1, f"RCT-5 FAILED: SBC A, 0x0F (0x10-0x0F-1) must set H=1, got {sbc_st['flags']}"

                ix = parse_hex(final["registers"]["ix"])
                hl = parse_hex(final["registers"]["hl"])
                assert ix == 0x2000, f"RCT-5 FAILED: IX corrupted by LD H/L,(IX+d)! got {hex(ix)}"
                assert hl == 0xAABB, f"RCT-5 FAILED: Expected HL=0xAABB from LD (IX+d),H/L + LD H/L,(IX+d), got {hex(hl)}"

                ldai_steps = [h for h in history if parse_hex(h["pc"]) == 0x0026]
                assert ldai_steps, "Did not reach PC=0x0026 after LD A, I"
                assert ldai_steps[0]["flags"]["pv"] == 1, f"RCT-5 FAILED: Expected IFF2/PV=1 after EI+RETI, got {ldai_steps[0]['flags']}"
                print("  ✓ RCT-5 SBC H-flag, LD H/L,(IX+d) preserves IX, and RETI IFF2 PASSED")
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proc.kill()


def test_special_regs_i_r_im_iff_snapshot_and_backstep():
    print("[TEST 5] Z80 CIP-3: live I, R, IM, IFF1, IFF2 snapshot & backstep restore...")
    # 0000: 3E 42    LD A, 0x42
    # 0002: ED 47    LD I, A
    # 0004: ED 5E    IM 2
    # 0006: FB       EI
    # 0007: 00       NOP
    # 0008: 76       HALT
    code = [0x3E, 0x42, 0xED, 0x47, 0xED, 0x5E, 0xFB, 0x00, 0x76]

    with tempfile.TemporaryDirectory(prefix="rct_cip3_") as tmp:
        hex_path = os.path.join(tmp, "cip3.hex")
        sock_path = os.path.join(tmp, "z80.sock")
        with open(hex_path, "w", encoding="utf-8") as f:
            f.write(make_intel_hex([(0x0000, code)]))

        proc = subprocess.Popen(
            [DAEMON_BIN, "--hex", hex_path, "--socket", sock_path],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        try:
            for _ in range(50):
                if os.path.exists(sock_path):
                    break
                time.sleep(0.05)
            assert os.path.exists(sock_path), "rct_z80_daemon failed to create socket"

            with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
                s.settimeout(5.0)
                s.connect(sock_path)

                init = send_cmd(s, "state")
                assert init["registers"]["i"] == "0x00"
                assert init["registers"]["im"] == 0
                assert init["registers"]["iff1"] is False
                assert init["registers"]["iff2"] is False

                steps = [init]
                for _ in range(10):
                    st = send_cmd(s, "step")
                    steps.append(st)
                    if st["halted"]:
                        break

                final = steps[-1]
                assert final["halted"], f"Expected HALT, got {final}"
                assert final["registers"]["i"] == "0x42", f"Expected I=0x42, got {final['registers']}"
                assert final["registers"]["im"] == 2, f"Expected IM=2, got {final['registers']}"
                assert parse_hex(final["registers"]["r"]) > 0, f"Expected R>0, got {final['registers']}"
                assert final["registers"]["iff1"] is True, f"Expected IFF1=True, got {final['registers']}"
                assert final["registers"]["iff2"] is True, f"Expected IFF2=True, got {final['registers']}"

                # Backstep all the way back to initial state
                restored = None
                for _ in range(len(steps) - 1):
                    restored = send_cmd(s, "backstep")

                assert restored is not None
                assert restored["registers"]["i"] == "0x00", f"Expected restored I=0x00, got {restored['registers']}"
                assert restored["registers"]["im"] == 0, f"Expected restored IM=0, got {restored['registers']}"
                assert restored["registers"]["iff1"] is False, f"Expected restored IFF1=False, got {restored['registers']}"
                assert restored["registers"]["iff2"] is False, f"Expected restored IFF2=False, got {restored['registers']}"
                print("  ✓ CIP-3 live I/R/IM/IFF1/IFF2 snapshot & backstep restore PASSED")
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    test_ed_instructions_and_backstep_registers()
    test_snapshot_history_multistep_memory_undo()
    test_asm_to_program_include_and_cleanup()
    test_rct5_alu_ix_and_reti_iff()
    test_special_regs_i_r_im_iff_snapshot_and_backstep()
    print("\n✨ ALL RETROCORETRACER-FBB REGRESSION TESTS PASSED")
