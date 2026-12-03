FROM rust:1.90-bookworm AS build
WORKDIR /workspace
COPY Cargo.toml Cargo.toml
COPY build.rs build.rs
COPY src ./src
COPY native ./native
RUN cargo build --release

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build /workspace/target/release/vortex-gateway /usr/local/bin/vortex-gateway
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/vortex-gateway"]
