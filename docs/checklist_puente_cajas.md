# Checklist manual — Puente Cajas

## Preparación

1. MySQL (XAMPP) en marcha.
2. En `backend/.env`: `PORT=3001`, `PUENTE_SECRETO` (misma cadena en Inventarios y Contabilidad), MySQL y SIRT.
3. En Inventarios `.env`: `CAJAS_URL=http://127.0.0.1:3001`, mismo `PUENTE_SECRETO`.
4. En Contabilidad `.env`: `CAJAS_PUBLIC_URL=http://127.0.0.1:3001`, mismo `PUENTE_SECRETO`.
5. Arrancar Boxbeef: `cd backend && npm start` → http://127.0.0.1:3001/
6. Arrancar Inventarios (:8501) y Contabilidad (:7000).

## Pruebas

- [ ] Entrar en :3001 como admin, editar un documento SIMED/referencia y **Guardar**.
- [ ] Desde Inventarios → **CAJAS**: abre `#logistica` autenticado; el cambio aparece (o en ≤15 s con la consulta activa).
- [ ] Enlace **Volver a la aplicación de origen** regresa a Inventarios si el token traía `volver`.
- [ ] Desde Contabilidad → **Cajas**: abre `#contabilidad`; en **Realizados** / cruce se ve el mismo dato (refresco ≤15 s).
- [ ] Token vencido o firma incorrecta: mensaje de error, sin sesión.
- [ ] Logística no puede abrir `#contabilidad` (redirige a su destino).

## API rápida

```text
GET /api/paso/puente?token=<payload.firma>
→ 302 Set-Cookie: paso=... Location: /#logistica|#contabilidad|#admin
```
