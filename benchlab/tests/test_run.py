import json
import sys
import numpy as np
import pytest
import run


def test_gflops():
    assert run.gflops(100, 0.002) == pytest.approx(1.0)


def test_parse_output_ok():
    assert run.parse_output("0.5 12.0\n") == (0.5, 12.0)


@pytest.mark.parametrize("bad", ["oops", "", "1 2 3", "0.5 12\nextra line"])
def test_parse_output_bad(bad):
    with pytest.raises(ValueError):
        run.parse_output(bad)


def test_is_correct():
    assert run.is_correct(1.0, 1.0 + 1e-12)
    assert not run.is_correct(1.0, 1.1)


def test_reference_checksum():
    a = np.array([[0, 1 / 7], [2 / 7, 3 / 7]])
    b = np.array([[0, 1 / 5], [2 / 5, 3 / 5]])
    assert run.reference_checksum(2) == pytest.approx(float((a @ b).sum()))


def fake(name, tool, cmd):
    return {"name": name, "lang": "Fake", "tool": tool, "src": "x", "max_n": None,
            "build": None, "cmd": cmd}


def test_missing_tool_skipped(tmp_path):
    rows = run.run_impl(fake("f", "no-such-tool-xyz", ["x"]), [4], 1, tmp_path)
    assert rows[0]["status"] == "skipped" and "not installed" in rows[0]["note"]


def test_garbage_output_error(tmp_path):
    rows = run.run_impl(fake("f", "python3", [sys.executable, "-c", "print('x')"]), [4], 1, tmp_path)
    assert rows[0]["status"] == "error"


def test_crash_error(tmp_path):
    cmd = [sys.executable, "-c", "import sys; sys.exit('boom')"]
    rows = run.run_impl(fake("f", "python3", cmd), [4], 1, tmp_path)
    assert rows[0]["status"] == "error" and "boom" in rows[0]["note"]


def test_wrong_answer(tmp_path):
    cmd = [sys.executable, "-c", "print('0.1 999.0')"]
    rows = run.run_impl(fake("f", "python3", cmd), [4], 1, tmp_path)
    assert rows[0]["status"] == "wrong" and rows[0]["gflops"] is None


def test_max_n_skips_large_sizes(tmp_path):
    impl = fake("f", "python3", [sys.executable, "-c", "print('0.1 1.0')"])
    impl["max_n"] = 4
    rows = run.run_impl(impl, [4, 8], 1, tmp_path)
    assert [r["n"] for r in rows] == [4, 8] and rows[1]["status"] == "skipped"


def test_main_writes_json(tmp_path, monkeypatch):
    impl = fake("numpy", "python3", [sys.executable, str(run.IMPL_DIR / "python/matmul_numpy.py")])
    monkeypatch.setattr(run, "IMPLS", [impl])
    out = tmp_path / "r.json"
    run.main(sizes=(8,), repeats=2, out=out, build_dir=tmp_path / "b")
    data = json.loads(out.read_text())
    assert set(data) == {"machine", "results"}
    r = data["results"][0]
    assert set(r) == {"name", "lang", "n", "seconds", "gflops", "status", "note"}
    assert r["status"] == "ok" and r["gflops"] > 0


@pytest.mark.parametrize("bad", ["nan nan", "inf 1.0", "0.1 nan", "-1 5.0"])
def test_parse_output_rejects_nonfinite_or_negative(bad):
    with pytest.raises(ValueError):
        run.parse_output(bad)


def test_missing_run_binary_is_error_not_crash(tmp_path):
    rows = run.run_impl(fake("f", "python3", ["/no/such/binary"]), [4], 1, tmp_path)
    assert rows[0]["status"] == "error"


def test_failing_build_tool_is_error_not_crash(tmp_path):
    impl = fake("f", "python3", ["x"])
    impl["build"] = [["/no/such/compiler"]]
    rows = run.run_impl(impl, [4], 1, tmp_path)
    assert rows[0]["status"] == "error"


def test_json_is_strict(tmp_path, monkeypatch):
    impl = fake("f", "python3", [sys.executable, "-c", "print('nan nan')"])
    monkeypatch.setattr(run, "IMPLS", [impl])
    out = tmp_path / "r.json"
    run.main(sizes=(4,), repeats=1, out=out, build_dir=tmp_path / "b")
    assert "NaN" not in out.read_text()
    assert json.loads(out.read_text())["results"][0]["status"] == "error"
