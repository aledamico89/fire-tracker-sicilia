"""Aggiunge a ogni js/css/font locale un'impronta del contenuto (file.js?v=1a2b3c4d).

Se un file cambia, cambia l'indirizzo: il browser non può usare una pagina nuova con il codice vecchio che ha in memoria.
Da lanciare dopo ogni modifica a web/*.js o web/*.css; la pubblicazione lo rilancia comunque.
"""
import hashlib, pathlib, re

WEB = pathlib.Path(__file__).resolve().parent.parent / 'web'
RIF = re.compile(r'((?:src|href)="|url\()((?:vendor/)?[\w.-]+\.(?:js|css|woff2))(?:\?v=\w+)?(?=[")])')


def timbra(f):
    testo = f.read_text()
    def uno(m):
        p = WEB / m[2]
        if not p.exists():
            raise SystemExit(f'{f.name}: manca {m[2]}')
        return f'{m[1]}{m[2]}?v={hashlib.sha256(p.read_bytes()).hexdigest()[:8]}'
    nuovo = RIF.sub(uno, testo)
    if nuovo != testo:
        f.write_text(nuovo)
        print('aggiornato', f.name)


timbra(WEB / 'atlante.css')   # prima il css: la sua impronta dipende da quella del carattere
for f in sorted(WEB.glob('*.html')):
    timbra(f)
