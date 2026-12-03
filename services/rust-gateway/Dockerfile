FROM rust:1.85-bookworm AS build
WORKDIR /workspace
COPY services/rust-gateway/Cargo.toml services/rust-gateway/Cargo.toml
COPY services/rust-gateway/build.rs services/rust-gateway/build.rs
COPY services/rust-gateway/src services/rust-gateway/src
COPY services/cpp-core services/cpp-core
RUN cargo build --release --manifest-path services/rust-gateway/Cargo.toml

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build /workspace/services/rust-gateway/target/release/vortex-gateway /usr/local/bin/vortex-gateway
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/vortex-gateway"]
