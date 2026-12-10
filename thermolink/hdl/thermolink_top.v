// ThermoLink receiver for an FPGA (e.g. iCE40): connect uart_rx_pin to the
// sensor node's TX. Decodes packets, drives the alarm LED and a fan PWM,
// and flashes an error LED for every packet that fails its CRC.
`timescale 1ns / 1ps
`default_nettype none

module thermolink_top #(
    parameter integer CLKS_PER_BIT = 417,   // 16 MHz / 38400
    parameter integer PWM_PRESCALE = 64
) (
    input  wire        clk,
    input  wire        rst,
    input  wire        uart_rx_pin,
    output wire        led_alarm,
    output wire        led_crc_error,
    output wire        fan_pwm_out,
    // status for a host / testbench
    output wire [7:0]  seq,
    output wire signed [15:0] temp_centi,
    output wire [15:0] raw,
    output wire [7:0]  flags,
    output wire [7:0]  fan_duty,
    output wire        pkt_valid,
    output wire        crc_err,
    output wire [15:0] good_count,
    output wire [15:0] bad_count
);
    wire [7:0] rx_data;
    wire       rx_valid, frame_err;

    uart_rx #(.CLKS_PER_BIT(CLKS_PER_BIT)) u_rx (
        .clk(clk), .rst(rst), .rx(uart_rx_pin),
        .data(rx_data), .valid(rx_valid), .frame_err(frame_err));

    packet_checker u_pkt (
        .clk(clk), .rst(rst), .rx_data(rx_data), .rx_valid(rx_valid),
        .seq(seq), .temp_centi(temp_centi), .raw(raw), .flags(flags),
        .pkt_valid(pkt_valid), .crc_err(crc_err),
        .good_count(good_count), .bad_count(bad_count));

    fan_pwm #(.PRESCALE(PWM_PRESCALE)) u_fan (
        .clk(clk), .rst(rst), .temp_centi(temp_centi), .fault(flags[1]),
        .duty(fan_duty), .pwm(fan_pwm_out));

    // stretch CRC-error pulses so the LED is visible (~65 ms at 16 MHz)
    reg [19:0] err_stretch = 0;
    always @(posedge clk)
        if (rst) err_stretch <= 0;
        else if (crc_err || frame_err) err_stretch <= {20{1'b1}};
        else if (err_stretch != 0) err_stretch <= err_stretch - 1'b1;

    assign led_crc_error = (err_stretch != 0);
    assign led_alarm     = flags[0];
endmodule

`default_nettype wire
