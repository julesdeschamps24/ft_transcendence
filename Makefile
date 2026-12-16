.PHONY: all up down clean re

all: up

up: .env
	docker compose up --build --detach --wait
	@echo "Ready: https://localhost:8443"

down:
	docker compose down

clean:
	docker compose down --volumes

re: clean
	$(MAKE) up

.env:
	@echo "Missing .env: copy yours here, or create it from .env.example (README, Setup)." >&2
	@exit 1
