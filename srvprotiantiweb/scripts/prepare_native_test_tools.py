"""Build a project-local Nginx for the real gateway regression on macOS/Linux."""
import hashlib
import json
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tarfile
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / '.audit-tmp/tools'
NGINX_VERSION = '1.30.8'
PCRE_VERSION = '10.49'
SOURCES = (
    (f'nginx-{NGINX_VERSION}',
     f'https://nginx.org/download/nginx-{NGINX_VERSION}.tar.gz',
     'f867314ada32e717b949930859656c48a72dc6657aec598db58af2f98a40e1c1'),
    (f'pcre2-{PCRE_VERSION}',
     f'https://github.com/PCRE2Project/pcre2/releases/download/pcre2-{PCRE_VERSION}/pcre2-{PCRE_VERSION}.tar.gz',
     '929f0b20e62879252a15886b06c89f1edef61a363cbd5826fb041080a5e557ae'),
)


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def source(name, url, digest):
    archive = TOOLS / 'downloads' / (name + '.tar.gz')
    archive.parent.mkdir(parents=True, exist_ok=True)
    if not archive.exists() or sha256(archive) != digest:
        print('Downloading ' + url, flush=True)
        with urllib.request.urlopen(url, timeout=60) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise RuntimeError('Source checksum mismatch: ' + name)
        archive.write_bytes(data)
    destination = TOOLS / 'src'
    destination.mkdir(parents=True, exist_ok=True)
    with tarfile.open(archive) as tar:
        for member in tar.getmembers():
            target = (destination / member.name).resolve()
            if destination.resolve() not in target.parents:
                raise RuntimeError('Unsafe source path: ' + member.name)
            if not (member.isfile() or member.isdir()):
                raise RuntimeError('Unsupported source entry: ' + member.name)
        tar.extractall(destination)
    return destination / name


def main():
    if sys.version_info < (3, 8):
        raise RuntimeError('Python 3.8 or newer is required')
    if platform.system() not in ('Darwin', 'Linux'):
        raise RuntimeError('Use the Windows Nginx package or NGINX_EXECUTABLE on Windows')
    for command in ('cc', 'make'):
        if not shutil.which(command):
            raise RuntimeError('Missing compiler tool: ' + command)
    binary = TOOLS / 'nginx/sbin/nginx'
    stamp = TOOLS / 'native-test-tools.json'
    if binary.exists() and stamp.exists():
        previous = json.loads(stamp.read_text())
        if (previous.get('nginxVersion') == NGINX_VERSION
                and previous.get('pcreVersion') == PCRE_VERSION
                and previous.get('binarySha256') == sha256(binary)):
            print('Reusing verified project-local Nginx: ' + str(binary))
            return
    elif binary.exists():
        raise RuntimeError('Refusing to overwrite an unrecorded Nginx: ' + str(binary))
    nginx, pcre = [source(*entry) for entry in SOURCES]
    commands = [
        ['./configure', '--prefix=' + str(TOOLS / 'nginx'),
         '--with-pcre=' + str(pcre), '--without-http_gzip_module'],
        ['make', '-j2'],
        ['make', 'install'],
    ]
    log = TOOLS / 'native-test-tools-build.log'
    with log.open('w') as output:
        for command in commands:
            print('Running ' + ' '.join(command), flush=True)
            subprocess.run(command, cwd=nginx, stdout=output,
                           stderr=subprocess.STDOUT, check=True)
    version = subprocess.run([str(binary), '-V'], capture_output=True,
                             text=True, check=True).stderr.strip()
    stamp.write_text(json.dumps({
        'nginxVersion': NGINX_VERSION, 'pcreVersion': PCRE_VERSION,
        'pythonVersion': platform.python_version(), 'platform': platform.platform(),
        'binary': str(binary), 'binarySha256': sha256(binary),
        'sources': [{'url': url, 'sha256': digest} for _, url, digest in SOURCES],
        'versionOutput': version,
    }, indent=2) + '\n')
    print('Ready: ' + str(binary), flush=True)
    print('Build log: ' + str(log), flush=True)


if __name__ == '__main__':
    main()
