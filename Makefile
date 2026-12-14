# Runs the whole site with Docker: make, then open https://localhost:8443
# .env must exist first: copy yours here, or create it from .env.example
# (README, Setup).

.PHONY: all up down logs clean re

all: up

# Builds the images, starts every service and waits until they are healthy
up: .env
	docker compose up --build --detach --wait
	@echo "Ready: https://localhost:8443"

# Stops the site, keeps the database and the uploaded files
down:
	docker compose down

logs:
	docker compose logs --follow

# Stops the site and deletes the database and the uploaded files
clean:
	docker compose down --volumes

re: clean
	$(MAKE) up

.env:
	@echo "Missing .env: copy yours here, or create it from .env.example (README, Setup)." >&2
	@exit 1
