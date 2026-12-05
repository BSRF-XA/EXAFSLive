"""Exercise the supplied nginx template on loopback with temporary TLS and two test accounts."""
import argparse
import base64
from contextlib import ExitStack
import http.client
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]


def browser_check(origin, password):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(ignore_https_errors=True, http_credentials={
            'username':'researcher1','password':password}, viewport={'width':1366,'height':768})
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.goto(origin + '/?demo=start')
        page.wait_for_selector('#plot-k [data-series-id=model]')
        assert page.locator('[data-space]:visible').count() == 3
        assert page.locator('.residual-card:visible').count() == 0
        curve = '#plot-k [data-series-id=model]'
        old = page.locator(curve).get_attribute('d')
        control = page.locator('#parameters [data-number="0"]')
        control.fill('1.1')
        control.dispatch_event('change')
        page.wait_for_function("old => document.querySelector('#plot-k [data-series-id=model]').getAttribute('d') !== old", arg=old)
        page.locator('[data-mode=fit]').click()
        page.locator('#fit-search-options summary').click()
        page.locator('#fit-algorithm').select_option('local')
        page.locator('#run-fit').click()
        page.wait_for_selector('#results .fit-range-summary', state='attached',timeout=120000)
        assert page.locator('#plot-residual [data-series-id]').count() == 2
        page.locator('#language').select_option('zh')
        page.locator('#fit-log').click()
        assert page.locator('.journal-list details').count() > 2
        with page.expect_download() as download:
            page.locator('#dialog-actions button').nth(1).click()
        journal = json.loads(Path(download.value.path()).read_text(encoding='utf-8-sig'))
        assert len(journal) == len({event['id'] for event in journal}) > 2
        assert not errors, errors
        print(f'Chromium: Cu, linked plots, parameter change, R fit, complex residual, Chinese journal ({len(journal)} records) passed.')
        browser.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--nginx', default=shutil.which('nginx'))
    ap.add_argument('--browser',action='store_true')
    ap.add_argument('--test-host',choices=('127.0.0.1','localhost'),default='127.0.0.1')
    args = ap.parse_args()
    if not args.nginx:
        ap.error('Specify the nginx executable with --nginx')
    with tempfile.TemporaryDirectory(prefix='exafs-') as name, ExitStack() as stack:
        tmp = Path(name)
        with socket.socket() as probe:
            probe.bind(('127.0.0.1',0))
            port = probe.getsockname()[1]
        origin = f'https://{args.test_host}:{port}'
        cert, key = (tmp/n for n in ('test.crt','test.key'))
        subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1',
                        '-addext','subjectAltName=IP:127.0.0.1,DNS:localhost','-out',str(cert),'-keyout',str(key)],capture_output=True,check=True)
        credentials = tmp/'users'
        passwords = {}
        def start(command):
            process = subprocess.Popen(command,stdout=subprocess.DEVNULL)
            def stop():
                process.terminate()
                process.wait(timeout=20)
            stack.callback(stop)
            return process
        for user in ('researcher1','researcher2'):
            passwords[user] = secrets.token_urlsafe()
            hashed = subprocess.check_output(['openssl','passwd','-6','-stdin'],input=passwords[user]+'\n',text=True).strip()
            with credentials.open('a') as stream:
                stream.write(user+':'+hashed+'\n')
            sock = tmp/(user+'.sock')
            backend = start([sys.executable,str(ROOT/'backend/server.py'),'--public-origin',origin,'--unix-socket',str(sock),'--work-dir',str(tmp/user)])
            deadline = time.monotonic()+15
            while not sock.exists():
                assert backend.poll() is None and time.monotonic()<deadline
                time.sleep(.05)
        text = (ROOT/'deploy/nginx.conf.example').read_text()
        text = text.replace('map $remote_user',f'upstream exafs_researcher2 {{ server unix:{tmp}/researcher2.sock; }}\nmap $remote_user')
        text = text.replace('default "";','default "";\n    researcher2 exafs_researcher2;')
        for before,after in [('listen 443 ssl;', f'listen 127.0.0.1:{port} ssl;'),('xafs.example.org',args.test_host),
                ('/run/exafs-researcher1/http.sock',str(tmp/'researcher1.sock')),
                ('/etc/exafslive/users.htpasswd',str(credentials)),('/etc/exafslive/tls/fullchain.pem',str(cert)),('/etc/exafslive/tls/privkey.pem',str(key))]:
            text = text.replace(before,after)
        temp_dirs = '\n'.join(f'{kind}_temp_path {tmp}/{kind};' for kind in ('client_body','proxy','fastcgi','uwsgi','scgi'))
        conf = tmp/'nginx.conf'
        conf.write_text(f'daemon off; master_process off; pid {tmp}/pid; error_log stderr error; events {{}} http {{ access_log off; {temp_dirs}\n{text} }}')
        cmd=[args.nginx,'-p',str(tmp),'-c',str(conf)]
        subprocess.run(cmd+['-t'],check=True)
        proxy=start(cmd)
        deadline=time.monotonic()+15
        while True:
            try:
                with socket.create_connection(('127.0.0.1',port),timeout=1):
                    break
            except OSError:
                assert proxy.poll() is None and time.monotonic()<deadline
                time.sleep(.05)
        ctx=ssl.create_default_context(cafile=str(cert))
        def get(path,user=None,token=None):
            conn=http.client.HTTPSConnection(args.test_host,port,context=ctx,timeout=15)
            headers={}
            if user:
                auth=base64.b64encode((user+':'+passwords[user]).encode()).decode()
                headers['Authorization']='Basic '+auth
            if token:
                headers['X-EXAFS-Token']=token
            try:
                conn.request('GET',path,headers=headers)
                res=conn.getresponse()
                return res.status,res.read()
            finally:
                conn.close()
        for path in ('/','/api/local-config','/api/v1/example'):
            assert get(path)[0]==401
        first,second=passwords.keys()
        status,config=get('/api/local-config',first)
        assert status==200
        token=json.loads(config)['token']
        assert get('/api/v1/example',first,token)[0]==200
        assert get('/api/v1/example',second,token)[0]==401
        assert get('/_ui/0.14.6-20261118-1/handoff/demo-data.zip',first)[1][:2]==b'PK'
        print('HTTPS, login challenge, authenticated project resources and account routing passed.')
        if args.browser:
            browser_check(origin,passwords[first])


if __name__=='__main__':
    main()
