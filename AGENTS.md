# Project architecture rules

- Serialize camera start and stop operations and invalidate stale scan callbacks, because overlapping media operations can leave the reader unavailable.
- Use library-supported facing-mode constraints, bounded viewfinder dimensions, and device fallbacks; keep scan callbacks in refs so data updates never restart the camera.
- Treat withdrawal creation as an explicit created-or-duplicate result, because the UI must never report success for a rejected insert.