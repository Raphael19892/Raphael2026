"""Registry of matrix-multiply implementations and how to build/run each one."""
import pathlib
import subprocess
import sys

IMPL_DIR = pathlib.Path(__file__).resolve().parent / "impl"

# build: list of commands; "{src}" = source file, "{out}" = build directory.
# cmd: command to run (without N); same placeholders.
IMPLS = [
    {"name": "c-naive", "lang": "C", "tool": "gcc", "src": "c/matmul.c", "max_n": None,
     "build": [["gcc", "-O2", "-o", "{out}/c_naive", "{src}"]], "cmd": ["{out}/c_naive"]},
    {"name": "cpp-tiled", "lang": "C++", "tool": "g++", "src": "cpp/matmul.cpp", "max_n": None,
     "build": [["g++", "-O2", "-std=c++17", "-o", "{out}/cpp_tiled", "{src}"]], "cmd": ["{out}/cpp_tiled"]},
    {"name": "rust-ikj", "lang": "Rust", "tool": "rustc", "src": "rust/matmul.rs", "max_n": None,
     "build": [["rustc", "-O", "-o", "{out}/rust_ikj", "{src}"]], "cmd": ["{out}/rust_ikj"]},
    {"name": "go-parallel", "lang": "Go", "tool": "go", "src": "go/matmul.go", "max_n": None,
     "build": [["go", "build", "-o", "{out}/go_parallel", "{src}"]], "cmd": ["{out}/go_parallel"]},
    {"name": "java-ikj", "lang": "Java", "tool": "javac", "src": "java/Matmul.java", "max_n": None,
     "build": [["javac", "-d", "{out}/java", "{src}"]], "cmd": ["java", "-cp", "{out}/java", "Matmul"]},
    {"name": "js-ikj", "lang": "JavaScript", "tool": "node", "src": "js/matmul.js", "max_n": None,
     "build": None, "cmd": ["node", "{src}"]},
    {"name": "python-pure", "lang": "Python", "tool": "python3", "src": "python/matmul_pure.py", "max_n": 128,
     "build": None, "cmd": [sys.executable, "{src}"]},
    {"name": "python-numpy", "lang": "Python (NumPy)", "tool": "python3", "src": "python/matmul_numpy.py", "max_n": None,
     "build": None, "cmd": [sys.executable, "{src}"]},
    {"name": "cuda-tiled", "lang": "CUDA", "tool": "nvcc", "src": "cuda/matmul.cu", "max_n": None,
     "build": [["nvcc", "-O2", "-o", "{out}/cuda_tiled", "{src}"]], "cmd": ["{out}/cuda_tiled"]},
]


def _fill(args, src, out):
    return [a.replace("{src}", str(src)).replace("{out}", str(out)) for a in args]


def build(impl, out_dir):
    """Build impl into out_dir; return the run command (list, without N).
    Raises subprocess.CalledProcessError if the build fails."""
    out_dir = pathlib.Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    src = IMPL_DIR / impl["src"]
    for step in impl["build"] or []:
        subprocess.run(_fill(step, src, out_dir), check=True, capture_output=True, text=True)
    return _fill(impl["cmd"], src, out_dir)
