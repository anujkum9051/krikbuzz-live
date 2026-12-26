FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
RUN mvn -B package
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/target/krikbuzz-live.jar app.jar
# The dual-reader rollout precedes this image. Override either flag independently.
ENV KB_COMPACT_WRITES=true KB_MANAGED_PUSH=true
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=65","-jar","app.jar"]
