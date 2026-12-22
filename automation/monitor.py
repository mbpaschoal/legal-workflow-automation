"""Start the two local APIs and the selected local workflow. Ctrl+C stops all three."""

import os
import shutil
import signal
import socket
import subprocess
import sys
import time
from pathlib import Path


def main():
    os.umask(0o077)
    folder = Path(os.environ["LEGALFLOW_INBOX"])
    if not folder.is_absolute() or folder.is_symlink() or not folder.is_dir():
        raise SystemExit("Set LEGALFLOW_INBOX to a dedicated local directory.")
    if not os.getenv("LEGALFLOW_DB") or os.getenv("LEGALFLOW_DB") == ":memory:":
        raise SystemExit("Set LEGALFLOW_DB to a persistent database path.")
    engine = os.environ.get("LEGALFLOW_ENGINE", "node-red")
    if engine not in ("node-red", "n8n"):
        raise SystemExit("Unsupported LEGALFLOW_ENGINE")
    if not shutil.which(engine) or not Path("ui/dist/index.html").is_file():
        raise SystemExit("Check the workflow executable and build the UI first.")
    subprocess.run(["node", "--input-type=module", "-e",
                    'import "pdfjs-dist/legacy/build/pdf.mjs"; import "./evidence.ts"; import "./pageText.ts"'],
                   cwd="ui", check=True)
    for port in (18726, 18727, 15679) + ((15681,) if engine == "n8n" else ()):
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"Porta {port} ocupada. Verifique se o LegalFlow já está aberto.")

    services = []
    try:
        for name, port in (("intake",18727), ("api",18726)):
            services.append(subprocess.Popen([
                sys.executable, "-B", "-m", "uvicorn", f"src.{name}:app",
                "--host", "127.0.0.1", "--port", str(port), "--no-access-log"
            ], env=dict(os.environ, LEGALFLOW_AUTOMATION="1", LEGALFLOW_ENGINE=engine)))
        services.append(subprocess.Popen(["sh", "automation/start.sh"],
                                         env=dict(os.environ, LEGALFLOW_WATCH="1")))
        print(f"LegalFlow AI · {engine} · http://127.0.0.1:18726/\nPDFs fictícios · {folder}\nCtrl+C para encerrar.",
              flush=True)
        while all(service.poll() is None for service in services):
            time.sleep(1)
        raise SystemExit("Um dos serviços foi interrompido.")
    except KeyboardInterrupt:
        pass
    finally:
        for service in reversed(services):
            if service.poll() is None:
                service.terminate()
        for service in services:
            try:
                service.wait(timeout=15)
            except subprocess.TimeoutExpired:
                service.kill()
                service.wait()


if __name__ == "__main__":
    def stop(*_):
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGHUP, stop)
    main()
