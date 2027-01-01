"""Produce a candidate only after the pinned render and isolated controls pass."""
import os,subprocess,sys,tempfile,shutil
from pathlib import Path
src,controls,output=map(lambda s:Path(s).resolve(),sys.argv[1:])
root=Path(__file__).resolve().parent
if output.exists() or not os.environ.get('CHROME') or not __debug__:raise SystemExit('Fresh destination, assertions and CHROME required')
env={k:v for k,v in os.environ.items() if k not in ['WIDTHS','CASES','PYTHONOPTIMIZE']}
def run(*cmd,cwd=None):subprocess.run(cmd,check=True,env=env,cwd=cwd)
with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
 stage=Path(tmp)/'stage'
 run(sys.executable,root/'build.py',src,stage)
 for path in stage.glob('*/*.mjs'):run('node','--check',path)
 run("node",root/"contract.mjs")
 run('node',root/'replay.mjs',stage,cwd=src)
 run(sys.executable,root/'check.py',cwd=src)
 run(sys.executable,root/'lab/gate.py',controls)
 run(sys.executable,root/"lab/parity.py",controls)
 stage.rename(output)
