# Changelog

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/)
e este projeto adere ao [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [0.1.0] - 2026-12-28

### Added
- Primeira versão beta do SDK, com a mesma arquitetura dos SDKs Android e Python: `Gonexar.initialize(new GonexarConfig({ apiKey }))` e `await Gonexar.analyze(request, clientRequestId)`.
- Análises `CAR_REGULATORY_ASSESSMENT`, `LOCATION_INTERSECTS`, `LOCATION_PROXIMITY` e `ROUTE_INTERSECTS`, com um builder em `Operations` e um interpretador em `Interpreters` para cada uma. O SDK confere antes do envio a geometria, a distância e o filtro obrigatório.
- Seleções `AreaSelection`, `PrisonSelection`, `ConservationUnitSelection`, `EmbargoSelection`, `IndigenousLandSelection` e `SigefSelection`, com constantes para os valores fixos do catálogo.
- `Resource` com uma visão tipada para cada base e os enrichments `AREA` e `PERIMETER`.
- Hierarquia `GonexarError`, com `errorCode` e `httpStatus` da API.
- Pacote ESM sem dependências, para Node.js 22.12 ou mais novo, que também carrega com `require`.
