// ThermoLink packet checker.
// Packet: A5 | seq | temp_lo temp_hi | raw_lo raw_hi | flags | crc8(bytes 1..6)
// Waits for the sync byte, runs the CRC over the six body bytes as they
// arrive, and on a matching CRC latches the fields and pulses pkt_valid.
// A mismatch pulses crc_err and returns to hunting for the sync byte.
`timescale 1ns / 1ps
`default_nettype none

module packet_checker (
    input  wire              clk,
    input  wire              rst,
    input  wire [7:0]        rx_data,
    input  wire              rx_valid,
    output reg  [7:0]        seq,
    output reg  signed [15:0] temp_centi,
    output reg  [15:0]       raw,
    output reg  [7:0]        flags,
    output reg               pkt_valid,
    output reg               crc_err,
    output reg  [15:0]       good_count,
    output reg  [15:0]       bad_count
);
    localparam [7:0] SYNC = 8'hA5;

    reg        hunting = 1'b1;
    reg [2:0]  idx = 0;               // body byte index 0..5, 6 = CRC byte
    reg [7:0]  crc = 0;
    reg [47:0] body = 0;              // the six body bytes, byte 0 in [7:0]
    wire [7:0] crc_next;

    crc8 u_crc (.crc_in(crc), .data(rx_data), .crc_out(crc_next));

    always @(posedge clk) begin
        pkt_valid <= 1'b0;
        crc_err   <= 1'b0;
        if (rst) begin
            hunting    <= 1'b1;
            good_count <= 0;
            bad_count  <= 0;
            seq        <= 0;
            temp_centi <= 0;
            raw        <= 0;
            flags      <= 0;
        end else if (rx_valid) begin
            if (hunting) begin
                if (rx_data == SYNC) begin
                    hunting <= 1'b0;
                    idx     <= 0;
                    crc     <= 8'h00;
                end
            end else if (idx < 3'd6) begin
                body <= {rx_data, body[47:8]};
                crc  <= crc_next;
                idx  <= idx + 1'b1;
            end else begin
                hunting <= 1'b1;
                if (rx_data == crc) begin
                    seq        <= body[7:0];
                    temp_centi <= body[23:8];
                    raw        <= body[39:24];
                    flags      <= body[47:40];
                    pkt_valid  <= 1'b1;
                    good_count <= good_count + 1'b1;
                end else begin
                    crc_err   <= 1'b1;
                    bad_count <= bad_count + 1'b1;
                end
            end
        end
    end
endmodule

`default_nettype wire
