# NEXO PLAN 2 — Horario que se organiza solo + avisos en todos los dispositivos
*Diseño acordado con Cristóbal el 12 dic 2026. Se construye antes de seguir con clientes.*

## 1. Tres cosas distintas
| | Qué es | Ejemplo | ¿Se mueve solo? |
|---|---|---|---|
| **Horario** | Bloques de **área** que hay que cubrir | 10:00–12:00 🩵 Inglés · 8:00–9:00 🟠 Trabajo | Sí: el asistente los agranda, achica o mueve |
| **Agenda** | Cosas **puntuales** con hora | Reunión 3:00 p. m. 🔒, grabación, entrega | No: manda sobre el horario |
| **Tareas** | Lo que se hace **dentro** de cada bloque | "Unit 5 vocabulario" (4×3) | Se ordenan por puntaje |

Las tareas vienen de NEXO Brain (`tareas`) y de las misiones de Negocios, Studio y Aprende. Cada tarea tiene **área** (= categoría del bloque).

## 2. Prioridad: importancia 1–5 × urgencia 1–5 (se queda igual)
Puntaje 1–25. Colores solo para leer rápido:
| Puntaje | Color | Qué hace el organizador |
|---|---|---|
| 20–25 | 🔴 | Primero en su bloque; si no cabe, **agranda el bloque** de esa área |
| 12–19 | 🟠 | Hoy, dentro de su bloque |
| 6–11 | 🟡 | Esta semana, donde haya espacio |
| 1–5 | ⚪ | Solo si sobra tiempo |
Alerta de Jessica (ya existe): 3 o más tareas ≥ 20 a la vez.

## 3. El organizador automático
Orden de cada día:
1. **Fijos que nunca se mueven:** colegio, dormir, rutina, citas 🔒 de la agenda.
2. **Bloques de área flexibles ↔:** se calcula cuánto necesita cada área = suma de minutos de sus tareas pesada por puntaje.
3. **Ajuste:** las áreas con 🔴 ganan minutos; las que no tienen tareas ceden minutos (con un mínimo por bloque, para no desaparecer áreas como Inglés o NEXO PC).
4. **Tareas adentro:** en cada bloque, de mayor a menor puntaje.
5. **Bloque sin tareas:** se deja el bloque tal cual (sin tareas genéricas).
6. Lo que no cupo → mañana (se ve en "No cupo").

Cuándo corre:
- **10 min antes de levantarte** (clases 4:50 · vacaciones 8:50) → aviso "Tu día está listo".
- Cuando cambia algo importante (tarea 🔴 nueva, cita nueva, bloque marcado "no pude").
- **21:00** revisa lo no hecho y lo pasa a mañana.

Siempre con **↩ Deshacer** del último arreglo. Sin tarjeta de aprobación (si no tocas nada, queda así).
Primero funciona **con reglas, sin IA** (gratis). Cuando entre A5 (clave de Claude), Harvey ajusta el reparto con IA.

## 4. Pantalla "Ahora"
Al abrir NEXO PLAN a cualquier hora: bloque actual en grande (área, hora, barra de tiempo), la tarea que toca con ✓ Hecha / ⏭ Después, lo que sigue y la agenda de hoy.

## 5. Avisos en todos los dispositivos
| Dispositivo | Cómo llega el aviso con la app cerrada | Requisito |
|---|---|---|
| Android (APK NEXO PLAN) | Ya funciona: notificaciones nativas programadas 14 días | Permiso de notificaciones + quitar ahorro de batería |
| Android (navegador) | Web Push | Chrome |
| iPhone / iPad | Web Push | Instalar en pantalla de inicio · iOS/iPadOS 16.4 o más |
| Mac | Web Push | Safari 16+ o Chrome |
| PC Windows | Web Push | Chrome o Edge (con "seguir ejecutando en segundo plano") |

Servidor: Supabase (gratis) → tabla `push_subs` (una fila por dispositivo), claves VAPID como secretos, Edge Function `push`, `pg_cron` cada 5 min mira qué bloque empieza y envía.

**Bandeja 🔔 única** (tabla `avisos`): vive en **NEXO PLAN** (campana arriba). Harvey muestra la misma bandeja y el Hub muestra el contador. Si un dispositivo no puede recibir push, todo queda en la bandeja.

Límite para no cansarse: 1 resumen 05:30 · 1 aviso al empezar cada bloque · 1 cierre 20:35 · urgentes (🔴 nueva, cita cambiada).

## 6. Fases
| Fase | Qué | Dónde |
|---|---|---|
| P1 | Tareas dentro del bloque de su área + pantalla Ahora | Nexo-plan |
| P2 | Organizador automático que ajusta bloques (05:30, al cambiar, 21:00) + deshacer | Nexo-plan |
| P3 | Bandeja 🔔 (`avisos`) en Plan, Harvey y Hub | ambos |
| P4 | Web Push en iPhone, iPad, Mac, PC y Android navegador | Supabase + ambos |
| P5 | Harvey con IA decide el reparto (cuando haya A5) | Supabase |

## 7. Diseño visual (12 dic 2026, pedido de Cristóbal)
- **Se mantiene el diseño actual de NEXO PLAN** (`docs/css/app.css` del repo Nexo-plan): fondo #0b0f1a, tarjetas #121829, tarjeta "Ahora" con degradado cian → morado, tareas con franja de color a la izquierda, barra inferior con íconos, letra del sistema. Nada cuadrado: bordes redondeados y botones tipo pastilla.
- **Cada botón tiene su color según la acción:** ✓ Hecha verde #00e676 · ⏭ Después azul #448aff · ✕ No pude rojo #ff5252 · ⏱ Cronómetro morado #b388ff · 📝 Nota cian #00e5ff · ↗ Abrir app = color de esa app · − rojo / + verde.
- Sale Ejercicio. Pestañas: Hoy (con Día · Semana) · Proyectos · Agenda · Yo (progreso + ajustes).
- Boceto: artifact "Boceto NEXO PLAN 2" en claude.ai.

## 8. Ajustes del 12 dic 2026 (respuestas de Cristóbal)
- **NEXO PC es un proyecto pausado**, no un área: no pide horas ni bloques hasta que se reactive.
- **El día se arma 10 min antes de levantarte**, según el horario activo: clases → 4:50 a. m. (se levanta 5:00) · vacaciones → 8:50 a. m. (se levanta 9:00–10:00). La hora de levantarse se edita en Yo › Horario base.
- Avisos que se repiten: máximo 2 veces (a los 10 y 20 min) y luego quedan en la bandeja; se puede cambiar en Yo › Avisos.
