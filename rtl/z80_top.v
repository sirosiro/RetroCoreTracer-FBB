// @intent:responsibility Z80 CPU トップモジュール
// @intent:observability Bus Glow / テレメトリ観測用プローブおよびタイムトラベル復元ポートの完全統合

module z80_top (
    input  wire        clk,
    input  wire        rst_n,

    // 外部 Z80 バスインターフェース
    output wire [15:0] addr,
    input  wire [7:0]  din,
    output wire [7:0]  dout,
    output wire        mreq_n,
    output wire        iorq_n,
    output wire        rd_n,
    output wire        wr_n,
    output wire        m1_n,

    // タイムトラベル（Undo 復元用）ポート
    input  wire        restore_en,
    input  wire [15:0] restore_pc,
    input  wire [15:0] restore_af,
    input  wire [15:0] restore_bc,
    input  wire [15:0] restore_de,
    input  wire [15:0] restore_hl,
    input  wire [15:0] restore_sp,
    input  wire [15:0] restore_ix,
    input  wire [15:0] restore_iy,
    input  wire [15:0] restore_af_alt,
    input  wire [15:0] restore_bc_alt,
    input  wire [15:0] restore_de_alt,
    input  wire [15:0] restore_hl_alt,
    input  wire [7:0]  restore_i,
    input  wire [7:0]  restore_r,
    input  wire [1:0]  restore_im,
    input  wire        restore_iff1,
    input  wire        restore_iff2,
    input  wire        restore_halted,

    // UI 観測用プローブ端子 (Bus Glow & Inspector)
    output wire [15:0] probe_pc,
    output wire [7:0]  probe_opcode,
    output wire [15:0] probe_af,
    output wire [15:0] probe_bc,
    output wire [15:0] probe_de,
    output wire [15:0] probe_hl,
    output wire [15:0] probe_af_alt,
    output wire [15:0] probe_bc_alt,
    output wire [15:0] probe_de_alt,
    output wire [15:0] probe_hl_alt,
    output wire [15:0] probe_ix,
    output wire [15:0] probe_iy,
    output wire [15:0] probe_sp,
    output wire [7:0]  probe_flags,
    output wire        probe_bus_active,
    output wire        probe_instr_boundary,
    output wire [2:0]  probe_prefix,
    output wire [6:0]  probe_state,
    output wire [7:0]  probe_i,
    output wire [7:0]  probe_r,
    output wire [1:0]  probe_im,
    output wire        probe_iff1,
    output wire        probe_iff2,
    output wire        halted
);

    // 内部相互接続ワイヤ
    wire [15:0] pc_wire;
    wire        pc_inc;
    wire        pc_load;
    wire [15:0] pc_new;

    wire [2:0]  reg_src_sel;
    wire [7:0]  reg_src_data;
    wire        reg_wr_en;
    wire [2:0]  reg_dst_sel;
    wire [7:0]  reg_wr_data;

    wire        pair_wr_en;
    wire [1:0]  pair_sel;
    wire [15:0] pair_wr_data;
    wire        pair_is_af;

    wire        sp_wr_en;
    wire [15:0] sp_new;

    wire        block_trans_en;
    wire        block_trans_dec;
    wire        block_search_en;
    wire        block_search_dec;

    wire        i_wr_en;
    wire [7:0]  i_wr_data;
    wire [7:0]  i_out;

    wire        r_wr_en;
    wire [7:0]  r_wr_data;
    wire [7:0]  r_out;

    wire        im_wr_en;
    wire [1:0]  im_wr_data;

    wire        iff_wr_en;
    wire        iff1_val;
    wire        iff2_val;
    wire        iff2_out;

    wire        ex_de_hl;
    wire        ex_af_af_alt;
    wire        exx;

    wire [5:0]  alu_op;
    wire [7:0]  alu_in_a;
    wire [7:0]  alu_in_b;
    wire [7:0]  alu_out_res;
    wire [7:0]  alu_out_f;
    wire        flags_wr_en;
    wire [7:0]  flags_wire;

    wire [15:0] alu_in_a16;
    wire [15:0] alu_in_b16;
    wire [15:0] alu_out_res16;

    wire [7:0]  acc_wire;
    wire [15:0] hl_wire;
    wire [15:0] bc_wire;
    wire [15:0] de_wire;
    wire [15:0] sp_wire;
    wire [15:0] ix_wire;
    wire [15:0] iy_wire;
    wire [1:0]  index_mode;

    assign probe_pc    = pc_wire;
    assign probe_flags = flags_wire;

    // 1. レジスタファイル
    z80_registers u_regs (
        .clk(clk),
        .rst_n(rst_n),
        .index_mode(index_mode),
        .reg_src_sel(reg_src_sel),
        .reg_src_data(reg_src_data),
        .reg_wr_en(reg_wr_en),
        .reg_dst_sel(reg_dst_sel),
        .reg_wr_data(reg_wr_data),
        .pair_wr_en(pair_wr_en),
        .pair_sel(pair_sel),
        .pair_wr_data(pair_wr_data),
        .pair_is_af(pair_is_af),
        .sp_wr_en(sp_wr_en),
        .sp_new(sp_new),
        .pc_inc(pc_inc),
        .pc_load(pc_load),
        .pc_new(pc_new),
        .pc_out(pc_wire),
        .ex_de_hl(ex_de_hl),
        .ex_af_af_alt(ex_af_af_alt),
        .exx(exx),
        .flags_wr_en(flags_wr_en),
        .flags_in(alu_out_f),
        .flags_out(flags_wire),
        .acc_out(acc_wire),
        .hl_out(hl_wire),
        .bc_out(bc_wire),
        .de_out(de_wire),
        .sp_out(sp_wire),
        .ix_out(ix_wire),
        .iy_out(iy_wire),
        .restore_en(restore_en),
        .restore_pc(restore_pc),
        .restore_af(restore_af),
        .restore_bc(restore_bc),
        .restore_de(restore_de),
        .restore_hl(restore_hl),
        .restore_sp(restore_sp),
        .restore_ix(restore_ix),
        .restore_iy(restore_iy),
        .restore_af_alt(restore_af_alt),
        .restore_bc_alt(restore_bc_alt),
        .restore_de_alt(restore_de_alt),
        .restore_hl_alt(restore_hl_alt),
        .restore_i(restore_i),
        .restore_r(restore_r),
        .restore_im(restore_im),
        .restore_iff1(restore_iff1),
        .restore_iff2(restore_iff2),
        .probe_af(probe_af),
        .probe_bc(probe_bc),
        .probe_de(probe_de),
        .probe_hl(probe_hl),
        .probe_af_alt(probe_af_alt),
        .probe_bc_alt(probe_bc_alt),
        .probe_de_alt(probe_de_alt),
        .probe_hl_alt(probe_hl_alt),
        .probe_ix(probe_ix),
        .probe_iy(probe_iy),
        .probe_sp(probe_sp),
        .block_trans_en(block_trans_en),
        .block_trans_dec(block_trans_dec),
        .block_search_en(block_search_en),
        .block_search_dec(block_search_dec),
        .i_wr_en(i_wr_en),
        .i_wr_data(i_wr_data),
        .i_out(i_out),
        .r_wr_en(r_wr_en),
        .r_wr_data(r_wr_data),
        .r_out(r_out),
        .im_wr_en(im_wr_en),
        .im_wr_data(im_wr_data),
        .iff_wr_en(iff_wr_en),
        .iff1_val(iff1_val),
        .iff2_val(iff2_val),
        .iff2_out(iff2_out),
        .probe_i(probe_i),
        .probe_r(probe_r),
        .probe_im(probe_im),
        .probe_iff1(probe_iff1),
        .probe_iff2(probe_iff2)
    );

    // 2. 算術論理演算ユニット (ALU)
    z80_alu u_alu (
        .alu_op(alu_op),
        .in_a(alu_in_a),
        .in_b(alu_in_b),
        .in_f(flags_wire),
        .out_res(alu_out_res),
        .out_f(alu_out_f),
        .in_a16(alu_in_a16),
        .in_b16(alu_in_b16),
        .out_res16(alu_out_res16)
    );

    // 3. 命令制御 & バスステートマシン
    z80_control u_ctrl (
        .clk(clk),
        .rst_n(rst_n),
        .bus_addr(addr),
        .bus_din(din),
        .bus_dout(dout),
        .bus_mreq_n(mreq_n),
        .bus_iorq_n(iorq_n),
        .bus_rd_n(rd_n),
        .bus_wr_n(wr_n),
        .bus_m1_n(m1_n),
        .pc_in(pc_wire),
        .pc_inc(pc_inc),
        .pc_load(pc_load),
        .pc_new(pc_new),
        .reg_src_sel(reg_src_sel),
        .reg_src_data(reg_src_data),
        .reg_wr_en(reg_wr_en),
        .reg_dst_sel(reg_dst_sel),
        .reg_wr_data(reg_wr_data),
        .pair_wr_en(pair_wr_en),
        .pair_sel(pair_sel),
        .pair_wr_data(pair_wr_data),
        .pair_is_af(pair_is_af),
        .sp_wr_en(sp_wr_en),
        .sp_new(sp_new),
        .acc_out(acc_wire),
        .hl_out(hl_wire),
        .bc_out(bc_wire),
        .de_out(de_wire),
        .sp_out(sp_wire),
        .ix_out(ix_wire),
        .iy_out(iy_wire),
        .index_mode(index_mode),
        .flags_in_wire(flags_wire),
        .block_trans_en(block_trans_en),
        .block_trans_dec(block_trans_dec),
        .block_search_en(block_search_en),
        .block_search_dec(block_search_dec),
        .i_wr_en(i_wr_en),
        .i_wr_data(i_wr_data),
        .i_out(i_out),
        .r_wr_en(r_wr_en),
        .r_wr_data(r_wr_data),
        .r_out(r_out),
        .im_wr_en(im_wr_en),
        .im_wr_data(im_wr_data),
        .iff_wr_en(iff_wr_en),
        .iff1_val(iff1_val),
        .iff2_val(iff2_val),
        .iff2_out(iff2_out),
        .ex_de_hl(ex_de_hl),
        .ex_af_af_alt(ex_af_af_alt),
        .exx(exx),
        .alu_op(alu_op),
        .alu_in_a(alu_in_a),
        .alu_in_b(alu_in_b),
        .alu_out_res(alu_out_res),
        .alu_in_a16(alu_in_a16),
        .alu_in_b16(alu_in_b16),
        .alu_out_res16(alu_out_res16),
        .flags_wr_en(flags_wr_en),
        .restore_en(restore_en),
        .restore_halted(restore_halted),
        .probe_opcode(probe_opcode),
        .probe_bus_active(probe_bus_active),
        .probe_instr_boundary(probe_instr_boundary),
        .probe_prefix(probe_prefix),
        .probe_state(probe_state),
        .halted(halted)
    );

endmodule
