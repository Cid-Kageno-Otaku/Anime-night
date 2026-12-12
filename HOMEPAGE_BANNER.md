# Homepage banner upload guide

The homepage hero artwork is an optional static asset. It is not stored in D1, SQLite, MinIO or R2.

After extracting the self-hosted release, upload/copy the image to this exact path inside the application directory:

`public/assets/anime-moon-night-hero.webp`

The launcher includes menu item **9) Show homepage banner upload location**, which prints the absolute server path and the public URL:

`/assets/anime-moon-night-hero.webp`

The application is prepared to serve this static asset from the Vite public directory. If the homepage hero image integration is enabled in the selected release, rebuild/restart with:

`docker compose up -d --build`

Do not upload the image to D1 or MinIO. MinIO is reserved for member-submitted creations/media. R2 is not enabled or required for self-hosting.
