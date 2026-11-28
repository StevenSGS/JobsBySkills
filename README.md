# JobsBySkills

[![CI](https://github.com/StevenSGS/JobsBySkills/actions/workflows/ci.yml/badge.svg)](https://github.com/StevenSGS/JobsBySkills/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Español** · [English](README.en.md)

Bolsa de empleo que empareja personas por habilidades comprobables en lugar de por títulos de puesto.

![Portada](docs/screenshots/01-home.png)

Un título como "ingeniero senior" comprime mucho contexto y pierde casi todo al cambiar de empresa. Una lista de habilidades es más estrecha, pero se puede verificar: el sistema compara lo que la oferta pide con lo que el perfil declara, y explica el resultado en lugar de devolver un número suelto.

![Análisis de encaje](docs/screenshots/03-ai-fit-strong.png)

## Arranque

Solo requiere un motor de contenedores: Docker o Podman, indistintamente.

Sin terminal, con doble clic:

| Fichero | Sistema |
|---|---|
| `start.sh` | Linux y BSD |
| `start.command` | macOS |
| `start.bat` | Windows |

Los tres abren un menú cuando hay terminal y arrancan sin preguntar cuando no
lo hay, que es lo que ocurre al hacer doble clic desde el gestor de archivos.

Desde una terminal:

```sh
git clone https://github.com/StevenSGS/JobsBySkills.git
cd JobsBySkills
./scripts/dev.sh
```

```
engine:  podman
compose: podman compose

ready: http://localhost:3000
database: postgresql://localhost:5432
```

El script detecta qué motor hay disponible, elige el proveedor de compose que funciona en esa máquina y levanta base de datos y API con datos ficticios ya cargados. Es idempotente: ejecutarlo dos veces deja el mismo estado.

| Comando | Efecto |
|---|---|
| `./scripts/dev.sh` | Levanta todo y espera al health check |
| `./scripts/dev.sh --empty` | Solo el esquema, base vacía |
| `./scripts/dev.sh --fresh` | Borra el volumen y vuelve a sembrar |
| `./scripts/dev.sh --status` | Muestra motor, contenedores y URLs |
| `./scripts/dev.sh --logs` | Sigue el log de la API |
| `./scripts/dev.sh --down` | Detiene sin borrar datos |
| `./scripts/dev.sh --clean` | Detiene y borra el volumen |

Para forzar un motor concreto: `CONTAINER_ENGINE=podman ./scripts/dev.sh`.

La detección resuelve tres cosas que no son obvias y que sí rompen al cambiar de motor:

| Problema | Solución |
|---|---|
| `podman compose` puede delegar en el plugin de Docker y fallar contra el socket de Podman | Se prefiere `podman-compose` independiente, y se rechaza el provider si es el de Docker |
| Podman no resuelve nombres cortos de imagen sin TTY | Las imágenes van calificadas (`docker.io/library/...`) |
| SELinux bloquea los volúmenes montados en Podman | `:z` en los bind mounts, que Docker ignora |

Ambos motores se prueban antes de dar el cambio por bueno.

### Frontend en desarrollo

```sh
npm install
npm run dev
```

Vite sirve el frontend en `:5199` y hace proxy de `/api` al backend en `:3000`, así que el cliente usa la misma ruta relativa en desarrollo y en producción, sin ramas por entorno.

### Cuentas de la semilla

Contraseña `demo1234` para todas. Los datos son inventados; los dominios usan `example.com` y no resuelven.

| Cuenta | Rol |
|---|---|
| `valeria.mendez@example.com` | Candidata, perfil frontend |
| `tomas.arrieta@example.com` | Candidato, perfil datos |
| `ines.robles@example.com` | Candidata, perfil plataforma |
| `talent@northwind.example.com` | Empresa |

## Arquitectura

```
src/
├── server.js                 express, pool de pg, health, sirve el SPA
└── api/
    ├── routes/               un fichero por recurso
    ├── lib/
    │   ├── repository.js     todas las consultas, parametrizadas
    │   ├── matching.js       puntuación, sin dependencias
    │   ├── ai-client.js      adaptadores multi-proveedor
    │   ├── token.js          firma y verificación HMAC
    │   └── validate.js       validación de entrada
    └── middleware/           sesión, rate limit, errores
```

| Decisión | Motivo |
|---|---|
| Un solo `schema.sql` | Lo usan el compose local y la base gestionada del despliegue, así que no pueden divergir |
| Consultas parametrizadas | Ninguna cadena llega a SQL, en ningún camino |
| Puntuación sin dependencias | La lógica que decide sobre una persona se puede probar sin base de datos ni red |
| Un módulo por recurso | Añadir un recurso es añadir un fichero, no tocar un router gigante |
| Errores centralizados | Ninguna ruta construye respuestas de fallo, y nunca se filtra un stack |

### Aislamiento entre visitantes

La demo es pública y compartida. Cada visitante recibe un identificador de sesión opaco que viaja en la cabecera `x-demo-session`. Las filas que crea llevan ese identificador; las lecturas se filtran por él. Los datos de la semilla no tienen sesión y son visibles para todos.

Un visitante nunca ve las postulaciones de otro. Hay pruebas dedicadas a esto, y se ejercita en cada petición de la suite.

### IA con la clave del visitante

Las funciones de IA aceptan la clave del propio visitante. Vive en `sessionStorage`, se envía en una cabecera por petición y el servidor la usa y la descarta: no se guarda, no se registra y no se devuelve.

| Proveedor | Protocolo |
|---|---|
| OpenAI, OpenRouter, Groq, Together, DeepSeek, llama.cpp, vLLM, Ollama, LM Studio | Chat Completions |
| Anthropic | Messages |
| Google Gemini | Generative Language |
| Cualquier otro | URL base propia, solo https |

Sin clave el análisis sigue funcionando con la puntuación por habilidades; solo se pierde la explicación redactada. La interfaz lo dice explícitamente.

## Pruebas

```sh
npm run test:unit    # 12 pruebas, sin base de datos
npm run test:api     # 23 pruebas contra un Postgres real
```

Las unitarias cubren la puntuación, que es lo que decide sobre una persona. Las de API arrancan el servidor contra la base sembrada y comprueban autenticación, aislamiento de sesión, aplicaciones, IA y errores.

## Demo

**https://jobsbyskills.stevensgs.workers.dev**

No hace falta instalar nada. La primera visita puede tardar hasta un minuto porque la instancia del backend arranca al recibir tráfico. Las cuentas de prueba están más arriba.

## Despliegue

El camino principal del proyecto es local: los contenedores. El despliegue existe para que la demo se pueda abrir desde un enlace, y usa el nivel gratuito de tres servicios.

| Pieza | Servicio | Nivel gratuito |
|---|---|---|
| Frontend (estático) | Cloudflare Workers | Ilimitado |
| API (Node) | Render | 750 h/mes, duerme tras 15 min |
| Base de datos | Neon | 1 GB, escala a cero a los 5 min |

Cada `push` a `main` ejecuta dos workflows:

- **CI**: pruebas unitarias, pruebas de API contra un Postgres real, build del frontend, build de la imagen y verificación de que el esquema se aplica dos veces sin error.
- **Deploy**: publica el frontend, dispara el despliegue del backend y comprueba que la API responde antes de dar el despliegue por bueno.

Un push que rompa las pruebas no llega a publicar nada.

Los valores del entorno desplegado viven en las variables y secretos del repositorio, no en el código: la cadena de conexión, el secreto de firma de sesiones y el origen permitido por CORS. El mismo `schema.sql` alimenta los contenedores y la base gestionada, así que ambos caminos no pueden divergir.

## Compatibilidad

Requiere Node 22 o superior, y Docker o Podman para el camino con contenedores.

| Plataforma | Estado |
|---|---|
| Linux | Sí |
| macOS | Sí |
| Windows | Sí, con Docker Desktop o WSL |
| FreeBSD | Parcial: la API corre, los contenedores dependen de jails |

## Licencia

MIT — ver [LICENSE](LICENSE). Todos los datos del repositorio son ficticios.
