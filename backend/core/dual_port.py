import os
import socket
import threading
import logging

logger = logging.getLogger(__name__)

def _proxy_stream(source, destination):
    try:
        while True:
            data = source.recv(8192)
            if not data:
                break
            destination.sendall(data)
    except Exception:
        pass
    finally:
        try:
            destination.shutdown(socket.SHUT_WR)
        except Exception:
            pass

def _handle_connection(client_sock, target_port):
    try:
        target_sock = socket.create_connection(('127.0.0.1', target_port), timeout=5)
    except Exception:
        try:
            client_sock.close()
        except Exception:
            pass
        return

    t1 = threading.Thread(target=_proxy_stream, args=(client_sock, target_sock), daemon=True)
    t2 = threading.Thread(target=_proxy_stream, args=(target_sock, client_sock), daemon=True)
    t1.start()
    t2.start()

def start_auxiliary_port_forwarder(primary_port: int):
    """
    Ensures that whether Railway routes public traffic to port 8000 or 8080,
    the application responds seamlessly on both ports simultaneously.
    """
    aux_port = 8000 if primary_port == 8080 else 8080

    def server_loop():
        server_sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        server_sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            server_sock.bind(('0.0.0.0', aux_port))
            server_sock.listen(128)
            while True:
                client_sock, _ = server_sock.accept()
                threading.Thread(target=_handle_connection, args=(client_sock, primary_port), daemon=True).start()
        except Exception as e:
            logger.debug(f"Auxiliary forwarder note: {e}")
        finally:
            server_sock.close()

    thread = threading.Thread(target=server_loop, daemon=True)
    thread.start()
