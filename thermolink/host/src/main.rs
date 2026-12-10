//! thermolink-decode: decode a ThermoLink byte stream.
//!
//!   thermolink-decode [FILE|-] [--format json|table] [--quiet]
//!
//! Reads a capture file, a serial device (configure it first, e.g.
//! `stty -F /dev/ttyUSB0 38400 raw -echo`) or stdin, prints one line per
//! packet and a summary on stderr. Exit code 2 if any CRC failed.

use std::io::{self, BufWriter, Read, Write};
use thermolink_decode::{Decoder, Packet, Stats};

enum Format {
    Json,
    Table,
}

fn print(out: &mut impl Write, fmt: &Format, p: &Packet) -> io::Result<()> {
    match fmt {
        Format::Json => writeln!(out, "{}", p.to_json()),
        Format::Table => writeln!(
            out,
            "{:>3}  {:>8.2} C  raw {:>5}  {}{}",
            p.seq,
            p.temp_c(),
            p.raw,
            if p.alarm() { "ALARM " } else { "" },
            if p.fault() { "FAULT" } else { "" }
        ),
    }
}

fn run() -> Result<bool, String> {
    let mut path = "-".to_string();
    let mut fmt = Format::Json;
    let mut quiet = false;
    let mut args = std::env::args().skip(1);
    while let Some(a) = args.next() {
        match a.as_str() {
            "--format" => {
                fmt = match args.next().as_deref() {
                    Some("json") => Format::Json,
                    Some("table") => Format::Table,
                    _ => return Err("--format expects json or table".into()),
                }
            }
            "--quiet" => quiet = true,
            "-h" | "--help" => {
                println!("usage: thermolink-decode [FILE|-] [--format json|table] [--quiet]");
                return Ok(true);
            }
            _ => path = a,
        }
    }

    let mut input: Box<dyn Read> = if path == "-" {
        Box::new(io::stdin().lock())
    } else {
        Box::new(std::fs::File::open(&path).map_err(|e| format!("{path}: {e}"))?)
    };

    let stdout = io::stdout();
    let mut out = BufWriter::new(stdout.lock());
    let mut decoder = Decoder::new();
    let mut stats = Stats::default();
    let mut packets = Vec::new();
    let mut buf = [0u8; 4096];
    loop {
        let n = input.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        decoder.push(&buf[..n], &mut packets);
        for p in packets.drain(..) {
            stats.add(&p);
            if !quiet {
                print(&mut out, &fmt, &p).map_err(|e| e.to_string())?;
            }
        }
        out.flush().map_err(|e| e.to_string())?; // live output on a serial port
    }

    let f = |v: Option<f64>| v.map_or("-".to_string(), |x| format!("{x:.2}"));
    eprintln!(
        "packets={} crc_errors={} lost={} skipped_bytes={} alarms={} faults={} min={} max={} mean={}",
        stats.packets,
        decoder.crc_errors,
        stats.lost,
        decoder.skipped_bytes,
        stats.alarms,
        stats.faults,
        f(stats.min),
        f(stats.max),
        f(stats.mean())
    );
    Ok(decoder.crc_errors == 0)
}

fn main() {
    match run() {
        Ok(true) => {}
        Ok(false) => std::process::exit(2),
        Err(e) => {
            eprintln!("thermolink-decode: {e}");
            std::process::exit(1);
        }
    }
}
