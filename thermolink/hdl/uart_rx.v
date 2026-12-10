// UART receiver, 8N1, LSB first.
// Samples each bit in its middle; a start bit that does not stay low for
// half a bit is treated as a glitch. frame_err pulses on a bad stop bit.
`timescale 1ns / 1ps
`default_nettype none

module uart_rx #(
    parameter integer CLKS_PER_BIT = 417   // 16 MHz / 38400 baud
) (
    input  wire       clk,
    input  wire       rst,
    input  wire       rx,
    output reg  [7:0] data,
    output reg        valid,
    output reg        frame_err
);
    localparam [1:0] IDLE = 2'd0, START = 2'd1, DATA = 2'd2, STOP = 2'd3;

    // two flip-flops against metastability (rx is asynchronous)
    reg rx_meta = 1'b1, rx_sync = 1'b1;
    always @(posedge clk) begin
        rx_meta <= rx;
        rx_sync <= rx_meta;
    end

    reg [1:0]  state = IDLE;
    reg [15:0] count = 0;
    reg [2:0]  bit_idx = 0;
    reg [7:0]  shift = 0;

    always @(posedge clk) begin
        valid     <= 1'b0;
        frame_err <= 1'b0;
        if (rst) begin
            state <= IDLE;
            count <= 0;
        end else begin
            case (state)
                IDLE: if (!rx_sync) begin
                    state <= START;
                    count <= 0;
                end
                START: begin
                    if (count == (CLKS_PER_BIT - 1) / 2) begin
                        if (!rx_sync) begin      // still low in the middle: real start bit
                            state   <= DATA;
                            count   <= 0;
                            bit_idx <= 0;
                        end else
                            state <= IDLE;       // glitch
                    end else
                        count <= count + 1'b1;
                end
                DATA: begin
                    if (count == CLKS_PER_BIT - 1) begin
                        count <= 0;
                        shift <= {rx_sync, shift[7:1]};
                        if (bit_idx == 3'd7) state <= STOP;
                        bit_idx <= bit_idx + 1'b1;
                    end else
                        count <= count + 1'b1;
                end
                STOP: begin
                    if (count == CLKS_PER_BIT - 1) begin
                        state <= IDLE;
                        count <= 0;
                        if (rx_sync) begin
                            data  <= shift;
                            valid <= 1'b1;
                        end else
                            frame_err <= 1'b1;
                    end else
                        count <= count + 1'b1;
                end
            endcase
        end
    end
endmodule

`default_nettype wire
