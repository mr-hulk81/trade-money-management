.PHONY: help setup dev build test typecheck up down rebuild logs ps
help:
	@echo 'setup dev build test typecheck up down rebuild logs ps'
setup:
	npm install
dev:
	npm run dev
build:
	npm run build
test:
	npm test
typecheck:
	npm run typecheck
up:
	docker compose up -d --build
down:
	docker compose down
rebuild:
	docker compose build --no-cache && docker compose up -d
logs:
	docker compose logs -f
ps:
	docker compose ps
