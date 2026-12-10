// CRC-8/SMBUS (polynomial 0x07, init 0x00, MSB first), one byte per clock.
// Pure combinational logic: the eight shift/xor steps unroll into a single
// XOR network, so a whole byte is absorbed in one cycle.
`timescale 1ns / 1ps
`default_nettype none

module crc8 (
    input  wire [7:0] crc_in,
    input  wire [7:0] data,
    output reg  [7:0] crc_out
);
    integer i;
    always @* begin
        crc_out = crc_in ^ data;
        for (i = 0; i < 8; i = i + 1)
            crc_out = crc_out[7] ? ((crc_out << 1) ^ 8'h07) : (crc_out << 1);
    end
endmodule

`default_nettype wire
