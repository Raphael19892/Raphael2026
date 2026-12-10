//! Replay a netlist dump: `cargo run --example replay -- FILE DT STEPS`
//! FILE holds the node count on the first line and the flat records after it.
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let txt = std::fs::read_to_string(&a[1]).expect("read");
    let mut it = txt.split_whitespace().map(|x| x.parse::<f64>().unwrap());
    let nodes = it.next().unwrap() as usize;
    let rec: Vec<f64> = it.collect();
    let dt: f64 = a[2].parse().unwrap();
    let steps: u32 = a[3].parse().unwrap();
    let mut s = circuit_engine::from_records(nodes, &rec);
    let mut fails = 0;
    for _ in 0..steps {
        if s.run(dt, 1) != 0 {
            fails += 1;
            if fails == 1 {
                eprintln!("first failure at t={}", s.t);
            }
        }
    }
    println!("t={:.4} fails={fails} v={:?}", s.t, s.v);
}
