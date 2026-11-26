# Guía paso a paso: Configurar Cloudflare para `Aval` y `work/`

Esta guía activa la protección perimetral real (DDoS, WAF solo Colombia `CO`, ocultación de IP y Cloudflare Turnstile) sobre tus dos aplicaciones independientes.

## Paso 1: Agregar tu dominio a Cloudflare (Plan Free)
1. Crea una cuenta gratuita en `https://dash.cloudflare.com`.
2. Haz clic en **Add a site**, escribe tu dominio (ej. `tudominio.com`) y selecciona el plan **Free**.
3. Cloudflare te entregará **2 Nameservers** (ej. `lara.ns.cloudflare.com` y `noah.ns.cloudflare.com`).
4. Entra a tu registrador de dominio (GoDaddy, Namecheap, Hostinger, etc.) y reemplaza los nameservers actuales por los de Cloudflare.

## Paso 2: Configurar DNS con Proxy activado (Nube Naranja)
En Cloudflare → **DNS → Records**, crea los dos subdominios con **Proxy status = Proxied (nube naranja)**:
- `pagos.tudominio.com` → apunta a tu servidor de `Aval` (o CNAME hacia Vercel/Railway).
- `pay.tudominio.com` → apunta a tu servidor independiente `work/`.

> **SSL/TLS:** En **SSL/TLS → Overview**, selecciona **Full (strict)** y activa **Always Use HTTPS** en *Edge Certificates*.

## Paso 3: Regla WAF obligatoria — Solo Colombia (`CO`)
En Cloudflare → **Security → WAF → Custom rules → Create rule**:
- **Rule name:** `Solo Colombia (CO)`
- **Field:** `Country` | **Operator:** `does not equal` | **Value:** `Colombia`
  - Expresión equivalente: `(ip.src.country ne "CO")`
- **Then take action:** `Block`
- Haz clic en **Deploy**.

Con esto, cualquier IP fuera de Colombia es cortada en el borde antes de consumir tu servidor o tu base de datos Neon, y todo el tráfico legítimo llega con la cabecera `CF-IPCountry: CO` verificada por nuestro `middleware.ts`.

## Paso 4: Activar protección contra Bots y DDoS
1. Ve a **Security → Bots** y activa **Bot Fight Mode**.
2. Ve a **Security → Settings** y deja **Security Level** en `Medium` o `High`.
3. En **Security → DDoS**, verifica que **HTTP DDoS attack protection** esté en `High` (viene incluido en el plan gratuito).

## Paso 5: Activar Cloudflare Turnstile (Anti-Bots invisible)
1. En el menú principal de Cloudflare (izquierda, fuera del dominio), abre **Turnstile → Add widget**.
2. **Widget name:** `TuMarca Pagos`
3. **Hostnames:** agrega `pagos.tudominio.com` y `pay.tudominio.com`.
4. **Widget Mode:** elige **Managed** (invisible para humanos reales, reta solo a tráfico sospechoso).
5. Copia las dos llaves generadas y agrégalas en las variables de entorno de producción de `work/` (y `Aval` si deseas):
   ```env
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAAA...
   TURNSTILE_SECRET_KEY=0x4AAAAAAA...
   ```
6. Al reiniciar `work/`, el widget de Turnstile y la CSP de `challenges.cloudflare.com` se activan automáticamente.
