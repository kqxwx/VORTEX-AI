FROM golang:1.23-alpine AS build
WORKDIR /src
COPY go.mod .
COPY main.go .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/events .

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/events /events
EXPOSE 8092
ENTRYPOINT ["/events"]
