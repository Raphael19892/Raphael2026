// i-k-j loop order matrix multiply on the JVM. Usage: java Matmul N
public class Matmul {
    public static void main(String[] args) {
        int n;
        try { n = Integer.parseInt(args[0]); } catch (Exception e) { n = -1; }
        if (n <= 0) { System.err.println("usage: Matmul N (N > 0)"); System.exit(1); }
        double[] a = new double[n * n], b = new double[n * n], c = new double[n * n];
        for (int k = 0; k < n * n; k++) { a[k] = (k % 7) / 7.0; b[k] = (k % 5) / 5.0; }
        long t0 = System.nanoTime();
        for (int i = 0; i < n; i++)
            for (int k = 0; k < n; k++) {
                double aik = a[i * n + k];
                for (int j = 0; j < n; j++) c[i * n + j] += aik * b[k * n + j];
            }
        double secs = (System.nanoTime() - t0) / 1e9;
        double sum = 0.0;
        for (double v : c) sum += v;
        System.out.printf(java.util.Locale.ROOT, "%.9f %.17g%n", secs, sum);
    }
}
