import shutil, subprocess
import numpy as np
import pytest
from registry import IMPLS, build


def reference(n):
    idx = np.arange(n * n, dtype=np.int64).reshape(n, n)
    a = (idx % 7) / 7.0
    b = (idx % 5) / 5.0
    return float((a @ b).sum())


@pytest.fixture(scope="session")
def built(tmp_path_factory):
    out = tmp_path_factory.mktemp("build")
    return {i["name"]: build(i, out) for i in IMPLS if shutil.which(i["tool"])}


def test_expected_impls_registered():
    names = {i["name"] for i in IMPLS}
    assert names == {"c-naive", "cpp-tiled", "rust-ikj", "go-parallel", "java-ikj",
                     "js-ikj", "python-pure", "python-numpy", "cuda-tiled"}


@pytest.mark.parametrize("impl", IMPLS, ids=lambda i: i["name"])
@pytest.mark.parametrize("n", [4, 37])
def test_impl_correct(impl, n, built):
    if impl["name"] not in built:
        pytest.skip(f"{impl['tool']} not installed")
    p = subprocess.run(built[impl["name"]] + [str(n)], capture_output=True, text=True, timeout=120)
    assert p.returncode == 0, p.stderr
    lines = p.stdout.strip().splitlines()
    assert len(lines) == 1
    secs, chk = map(float, lines[0].split())
    assert secs >= 0
    ref = reference(n)
    assert abs(chk - ref) <= 1e-9 * max(1, abs(ref))
