---
title: Building Zero-Dependency Local CLIs with Go and Embedded SQLite
date: 2024-08-19
description: Architectural insights on compiling pure-Go embedded databases without CGO and implementing sub-millisecond local Git telemetry.
readingTime: 5 min read
tags:
  - Go
  - SQLite
  - CLI
---

Developer experience tools thrive when they have zero installation friction. When users can run a simple `brew install` or `go install` and receive a single, statically linked binary without external runtime daemons or C compiler dependencies, adoption skyrockets.

## Escaping the CGO Trap

SQLite has long been the gold standard for embedded local storage. However, conventional Go wrappers like `mattn/go-sqlite3` require **CGO**, complicating cross-platform builds and static linking across diverse Linux distributions.

By migrating to pure-Go SQLite transpiled directly from the upstream C source (via `modernc.org/sqlite`), we retain full ACID compliance and Write-Ahead Logging (WAL) while enabling cross-compilation across any architecture:

```go
package db

import (
	"database/sql"
	_ "modernc.org/sqlite"
)

func OpenSessionDB(path string) (*sql.DB, error) {
	return sql.Open("sqlite", path+"?_journal=WAL&_busy_timeout=5000")
}
```

## Hook-Based Telemetry Over Background Daemons

Persistent daemons drain laptop battery and raise privacy concerns. In contrast, tapping into native Git lifecycle hooks (`post-commit`, `post-checkout`) allows terminal tools to gather precise developer telemetry with sub-millisecond execution times and zero idle CPU consumption.
