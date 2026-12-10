# ThermoLink: one command builds and checks the whole chain.
#
#   make            build everything and run tools/verify.py
#   make test       unit tests (Rust, Go, JS CRC)
#   make serve      dashboard on http://localhost:8080 fed by the simulated capture
#   make demo       dashboard with the built-in simulator
#   make flash PORT=/dev/ttyUSB0   program a real Arduino Uno / Nano
#
# Needs: python3, ngspice, avr-gcc + avr-libc, simavr (libsimavr-dev, libelf-dev),
# iverilog, yosys, cargo, go, node. See README.md.

B        := build
MCU      := atmega328p
F_CPU    := 16000000UL
AVRFLAGS := -mmcu=$(MCU) -DF_CPU=$(F_CPU) -Os -std=gnu11 -Wall -Wextra -Ifirmware -I$(B)
HDL      := hdl/uart_rx.v hdl/crc8.v hdl/packet_checker.v hdl/fan_pwm.v hdl/thermolink_top.v
PORT     ?= /dev/ttyUSB0

.PHONY: all verify spice table vectors firmware sim hdl synth decode server test serve demo flash clean

all: verify

verify: spice sim hdl synth decode
	python3 tools/verify.py

$(B):
	mkdir -p $(B)

# --- SPICE + Python design -------------------------------------------------------
spice: $(B)/frontend.csv
$(B)/frontend.csv: spice/frontend.cir tools/model.py tools/design.py | $(B)
	python3 tools/design.py spice

table: firmware/ntc_table.h
firmware/ntc_table.h dashboard/model.js &: tools/model.py tools/design.py
	python3 tools/design.py table

vectors: spec/crc_vectors.txt $(B)/crc_vectors.h
spec/crc_vectors.txt $(B)/crc_vectors.h &: tools/model.py tools/design.py | $(B)
	python3 tools/design.py vectors

# --- AVR firmware: C + assembly ------------------------------------------------------
firmware: $(B)/thermolink.hex $(B)/crc_test.elf
$(B)/thermolink.elf: firmware/main.c firmware/crc8.S firmware/thermolink.h firmware/ntc_table.h | $(B)
	avr-gcc $(AVRFLAGS) firmware/main.c firmware/crc8.S -o $@
	avr-size $@
$(B)/thermolink.hex: $(B)/thermolink.elf
	avr-objcopy -O ihex -R .eeprom $< $@
$(B)/crc_test.elf: firmware/crc_test.c firmware/crc8.S $(B)/crc_vectors.h | $(B)
	avr-gcc $(AVRFLAGS) firmware/crc_test.c firmware/crc8.S -o $@

# --- simavr: run the real firmware binary against the SPICE voltages ----------------------
$(B)/harness: sim/harness.c | $(B)
	gcc -O2 -Wall -Wextra $< -o $@ -lsimavr -lelf
sim: $(B)/sim_log.csv $(B)/crc_avr.bin
$(B)/sim_log.csv $(B)/uart.bin &: $(B)/harness $(B)/thermolink.elf $(B)/frontend.csv
	$(B)/harness sweep $(B)/thermolink.elf $(B)/frontend.csv $(B)/uart.bin $(B)/sim_log.csv
$(B)/crc_avr.bin: $(B)/harness $(B)/crc_test.elf
	$(B)/harness run $(B)/crc_test.elf 60 $@

# --- Verilog: FPGA receiver fed with the firmware's own UART bytes ------------------------
hdl: $(B)/hdl_log.txt $(B)/tb_crc8
$(B)/uart.hex: $(B)/uart.bin
	od -An -v -tx1 -w1 $< | tr -d ' ' > $@
$(B)/tb_crc8: hdl/crc8.v hdl/tb_crc8.v | $(B)
	iverilog -g2012 -Wall -o $@ $^
$(B)/tb_thermolink: $(HDL) hdl/tb_thermolink.v | $(B)
	iverilog -g2012 -Wall -o $@ $^
# Packet 10 gets one flipped bit: the FPGA must reject exactly that frame.
$(B)/hdl_log.txt: $(B)/tb_thermolink $(B)/uart.hex
	vvp -n $(B)/tb_thermolink +NBYTES=$$(stat -c%s $(B)/uart.bin) +CORRUPT=10 > $@
	tail -4 $@

synth: $(B)/synth_ice40.txt
$(B)/synth_ice40.txt: $(HDL) | $(B)
	yosys -q -p "read_verilog $(HDL); synth_ice40 -top thermolink_top; tee -o $@ stat" > /dev/null

# --- Rust + Go ------------------------------------------------------------------------
decode: $(B)/uart.bin
	cd host && cargo build --release -q
	host/target/release/thermolink-decode $(B)/uart.bin --format table --quiet

server: $(B)/thermolink-server
$(B)/thermolink-server: $(wildcard server/*.go) | $(B)
	cd server && go build -o ../$@ .

test:
	cd host && cargo test -q
	cd server && go test ./...
	python3 tools/verify.py > /dev/null || (python3 tools/verify.py; exit 1)

serve: $(B)/thermolink-server $(B)/uart.bin
	$(B)/thermolink-server -replay $(B)/uart.bin -web dashboard

demo: $(B)/thermolink-server
	$(B)/thermolink-server -demo -web dashboard

flash: $(B)/thermolink.hex
	avrdude -p m328p -c arduino -P $(PORT) -b 115200 -U flash:w:$<:i

clean:
	rm -rf $(B) host/target
