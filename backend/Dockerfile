FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY pom.xml .
COPY src src
RUN --mount=type=cache,id=finctra-risk-maven,target=/root/.m2/repository mvn -B package
FROM eclipse-temurin:17-jre-jammy
RUN useradd --system --uid 10001 --create-home risk
WORKDIR /app
COPY --from=build /src/target/lex-risk-1.0.0.jar app.jar
USER risk
EXPOSE 4180
ENTRYPOINT ["java","-jar","app.jar"]
