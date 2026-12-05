"""Exercise real TCP admission, including sockets pre-opened by web browsers."""
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler
import socket
import threading

from server import LocalHTTPServer


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-Length', '5')
        self.end_headers()
        self.wfile.write(b'ready')


def test_preopened_browser_connections_survive_accept_pause():
    # Admit four browsers' six connections while the accept loop is not scheduled.
    # Do not retry connections: the previous Windows backlog of 5 loses this burst.
    with LocalHTTPServer(('127.0.0.1', 0), Handler) as server:
        sockets = []
        thread = None
        try:
            for _ in range(24):
                sockets.append(socket.create_connection(server.server_address, timeout=1))
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()

            def fetch(sock):
                sock.sendall(b'GET / HTTP/1.0\r\nHost: localhost\r\n\r\n')
                response = b''
                while chunk := sock.recv(4096):
                    response += chunk
                return response

            with ThreadPoolExecutor(max_workers=24) as pool:
                responses = list(pool.map(fetch, sockets))
            assert all(b' 200 OK\r\n' in r and r.endswith(b'ready') for r in responses)
        finally:
            for sock in sockets:
                sock.close()
            if thread:
                server.shutdown()
                thread.join(timeout=5)
