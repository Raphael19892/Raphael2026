// i-k-j loop order matrix multiply. Usage: matmul N
use std::time::Instant;

fn main() {
    let n: usize = match std::env::args().nth(1).and_then(|s| s.parse().ok()) {
        Some(v) if v > 0 => v,
        _ => { eprintln!("usage: matmul N (N > 0)"); std::process::exit(1); }
    };
    let a: Vec<f64> = (0..n * n).map(|k| (k % 7) as f64 / 7.0).collect();
    let b: Vec<f64> = (0..n * n).map(|k| (k % 5) as f64 / 5.0).collect();
    let mut c = vec![0.0f64; n * n];
    let t0 = Instant::now();
    for i in 0..n {
        let row = &mut c[i * n..(i + 1) * n];
        for k in 0..n {
            let aik = a[i * n + k];
            let brow = &b[k * n..(k + 1) * n];
            for j in 0..n { row[j] += aik * brow[j]; }
        }
    }
    let secs = t0.elapsed().as_secs_f64();
    let sum: f64 = c.iter().sum();
    println!("{:.9} {:e}", secs, sum);
}
