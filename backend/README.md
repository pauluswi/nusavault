# Backend workspace

This Maven workspace is reserved for the Spring Boot API, blockchain adapters, event indexer, and persistence layers described in [`../docs/arc42.md`](../docs/arc42.md).

The current module is only a Java 21 build scaffold. It has no API, Spring components, database driver, or blockchain client yet. CI runs Maven `verify` to check that the workspace compiles without requiring PostgreSQL, Docker, or network services at runtime.
