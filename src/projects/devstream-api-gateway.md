---
layout: layouts/casestudy.njk
title: "DevStream API Gateway"
description: "Ultra-low-latency distributed reverse proxy with rate limiting, JWT validation, and live observability metrics."
date: 2024-05-18
year: "2024"
featured: false
status: "Production"
role: "Backend & Infrastructure Engineer"
timeline: "5 Months · 2024"
focus: "Rust, Tokio, HTTP/3, Concurrency"
outcome: "Architected a high-throughput Rust API gateway achieving sub-0.8ms P99 latency while serving 25,000 req/sec at just 35MB RAM footprint."
link: "https://example.com/devstream"
github: "https://github.com/example/devstream"
tags: ["project", "Rust", "Tokio", "HTTP/3", "Docker"]
---

## 1. Context

As our microservices architecture expanded to over 40 backend services, the existing API edge ingress was handled by a fleet of Node.js and Go reverse proxies. Under peak traffic surges and promotional campaigns, the infrastructure began exhibiting critical bottlenecks:

- **Garbage Collection (GC) Latency Spikes**: Runtime GC pauses in the existing gateway caused periodic P99 latency spikes exceeding 120ms, triggering cascading timeouts in upstream microservices.
- **Cryptographic Verification Overhead**: Verifying asymmetric RS256 JWT tokens on every inbound request consumed over 60% of gateway CPU capacity.
- **Distributed Rate Limiting Saturation**: Direct per-request Redis queries for sliding-window rate limiting overwhelmed the cache cluster, creating a single point of failure.

As Backend & Infrastructure Engineer, my mission was to architect and deploy a purpose-built edge gateway in Rust leveraging zero-copy networking, async I/O, and hardware-accelerated cryptography.

---

## 2. Outcome

By engineering **DevStream** in Rust on top of the Tokio runtime and Hyper HTTP primitives:

- **Sub-0.8ms P99 Latency**: Reduced 99th-percentile request overhead from 18.5ms to 0.74ms under 25,000 sustained requests per second.
- **70% Infrastructure Cost Reduction**: Consolidated 16 large proxy container instances into just 3 lean Rust binaries, cutting monthly compute spend by 70%.
- **Zero-Downtime Route Reconfiguration**: Implemented atomic route reloading via `arc-swap`, updating upstream routing tables dynamically without dropping open TCP/QUIC streams.

---

## 3. Key Stages

### Stage 1: Async Pipeline & Zero-Copy I/O
We designed the network pipeline on Hyper and Tokio, using `bytes::Bytes` reference-counted slices for header parsing and URI routing. By avoiding string copies and heap allocations in the hot path, request payloads are forwarded directly from the inbound socket buffer to the upstream socket buffer.

### Stage 2: Hardware-Accelerated JWT Signature Caching
Rather than computing expensive RSA public-key verifications on every request, we implemented a lock-free `sharded-slab` LRU cache for valid token signatures paired with SIMD-accelerated base64 decoding via `ring`. Repeated requests from authenticated users are validated in less than 4 microseconds.

### Stage 3: Two-Tier Hybrid Rate Limiting
To prevent Redis connection exhaustion, we created a tiered rate-limiting algorithm:
- **Tier 1 (Local)**: High-speed local token buckets in thread-local atomics manage bursts and immediately reject malicious floods.
- **Tier 2 (Global)**: Asynchronous background thread pools sync token consumption to Redis in 50ms batch intervals via pipelined Redis transactions, maintaining global cluster limits with minimal network overhead.

### Stage 4: Chaos Engineering & Soak Testing
We subjected the gateway to rigorous soak testing using `wrk2` and custom Jepsen network partition simulations, verifying graceful degradation during upstream service crashes, Redis partitions, and TLS renegotiation storms.

---

## 4. Final Design & Architecture

### Edge Gateway Request Lifecycle

```
[ Client Traffic (HTTP/1.1, HTTP/2, HTTP/3 QUIC) ]
                       |
                       v
+-----------------------------------------------------------+
|               DevStream Rust Ingress Layer                |
|                                                           |
|  +--------------------+     +--------------------------+  |
|  | TLS Termination    | --> | Zero-Copy Header Parser  |  |
|  | (rustls / OpenSSL) |     | (httparse / SIMD-base64) |  |
|  +--------------------+     +--------------------------+  |
|                                          |                |
|  +---------------------------------------+                |
|  |                                                        |
|  v                                                        |
|  +--------------------+     +--------------------------+  |
|  | JWT Validation     | --> | Two-Tier Rate Limiter    |  |
|  | (SIMD + LRU cache) |     | (Local Atomics + Redis)  |  |
|  +--------------------+     +--------------------------+  |
|                                          |                |
|  +---------------------------------------+                |
|  |                                                        |
|  v                                                        |
|  +--------------------+     +--------------------------+  |
|  | Circuit Breaker    | --> | Upstream Load Balancer   |  |
|  | (Moving P99 window)|     | (Round Robin / P2C)      |  |
|  +--------------------+     +--------------------------+  |
+------------------------------+----------------------------+
                               | Upstream Multiplexing
                               v
               [ Internal Microservice Mesh ]
```

### Composable Middleware Stack (Tower Service)
DevStream is constructed using Tower's service abstraction, allowing zero-cost compile-time composition of middleware filters:

```rust
use tower::{ServiceBuilder, Service};
use devstream_core::{RateLimiter, JwtAuth, CircuitBreaker, ProxyService};

pub fn build_gateway_pipeline(config: GatewayConfig) -> impl Service<Request> {
    ServiceBuilder::new()
        .layer(TraceLayer::new_for_http())
        .layer(JwtAuthLayer::new(config.jwt_keys))
        .layer(RateLimiterLayer::new(config.rate_limits))
        .layer(CircuitBreakerLayer::new(config.thresholds))
        .service(ProxyService::new(config.upstreams))
}
```

### Declarative Route Specification
Routes and circuit breakers are declared via hot-reloadable YAML or etcd keys:

```yaml
routes:
  - id: billing-service
    match:
      path_prefix: /v1/billing/
    upstreams:
      - addr: 10.0.4.12:8080
        weight: 80
      - addr: 10.0.4.13:8080
        weight: 20
    circuit_breaker:
      error_threshold_percentage: 15
      recovery_time_seconds: 30
    rate_limit:
      requests_per_second: 1200
      burst: 300
```

---

## 5. Measurable Impact

| Metric | Legacy Proxy Fleet | DevStream (Rust) | Improvement |
| :--- | :--- | :--- | :--- |
| **P50 Latency** | 4.20 ms | 0.31 ms | **92.6% Lower** |
| **P99 Latency** | 18.50 ms | 0.74 ms | **96.0% Lower** |
| **Peak Throughput** | 4,800 req/sec | 26,500 req/sec | **+452% Capacity** |
| **Memory Footprint (per inst)**| 512 MB | 34 MB | **93.3% Reduction** |
| **CPU Utilization at 10k req/s**| 78% | 11% | **85.9% Reduction** |
| **Infrastructure Node Count** | 16 Containers | 3 Containers | **70% Cost Savings** |

---

## 6. Learnings & Next Steps

### Key Learnings:
- **Rust's compile-time safety prevents edge outages**: Zero race conditions or segmentation faults occurred throughout 9 months of production ingress under billions of requests.
- **Zero-copy ergonomics require deliberate architecture**: Utilizing `bytes::Bytes` and borrowing slices across Tokio asynchronous tasks eliminated memory copying, unlocking near line-rate proxy throughput.
- **Batching Redis synchronization prevents cache stampedes**: Moving from synchronous network round-trips to local lock-free counters with background batch flushing reduced Redis load by 98%.

### Next Steps & Roadmap:
- Adding WebAssembly (Wasm) runtime embedding via Wasmer to let internal teams deploy sandboxed custom Lua/Rust auth filters.
- Native HTTP/3 QUIC connection migration for mobile clients transitioning between Wi-Fi and cellular networks.
