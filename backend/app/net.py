"""Outbound-request guard: never let a browser-supplied URL reach the server's private network."""
from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urlparse


def public_host(url: str) -> bool:
    """True only for http(s) URLs whose host resolves exclusively to public addresses."""
    try:
        p = urlparse(url)
        if p.scheme not in ("http", "https") or not p.hostname:
            return False
        for info in socket.getaddrinfo(p.hostname, None):
            ip = ipaddress.ip_address(info[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
                return False
        return True
    except (OSError, ValueError):
        return False
